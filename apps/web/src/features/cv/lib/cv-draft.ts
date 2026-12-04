import { z } from "zod";

// The CV builder's data. Same shape and limits as career-service
// (CvDraftRules), so a save the browser allows is never refused there.

export const LIMITS = {
  bytes: 64 * 1024,
  sections: 12,
  items: 15,
  bullets: 8,
  links: 4,
  line: 300,
  summary: 1_000,
  sectionTitle: 60,
  fullName: 80,
  headline: 100,
  email: 254,
  phone: 40,
  location: 100,
  link: 200,
  itemTitle: 120,
  itemOrg: 120,
  itemLocation: 80,
  skillLabel: 60,
} as const;

export const SECTION_KINDS = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "custom",
] as const;

export type SectionKind = (typeof SECTION_KINDS)[number];

const itemSchema = z.object({
  id: z.string(),
  title: z.string(),
  org: z.string(),
  location: z.string(),
  start: z.string(),
  end: z.string(),
  current: z.boolean(),
  bullets: z.array(z.string()),
  label: z.string(),
  value: z.string(),
});

const sectionSchema = z.object({
  id: z.string(),
  kind: z.enum(SECTION_KINDS),
  title: z.string(),
  hidden: z.boolean(),
  text: z.string(),
  items: z.array(itemSchema),
});

export const draftSchema = z.object({
  version: z.literal(1),
  template: z.literal("classic"),
  profile: z.object({
    fullName: z.string(),
    headline: z.string(),
    email: z.string(),
    phone: z.string(),
    location: z.string(),
    links: z.array(z.string()),
  }),
  sections: z.array(sectionSchema),
});

export type CvDraft = z.infer<typeof draftSchema>;
export type CvSection = CvDraft["sections"][number];
export type CvItem = CvSection["items"][number];
export type CvProfile = CvDraft["profile"];

/** Default titles, and what the two main fields of an item mean for each kind. */
export const KIND_INFO: Record<SectionKind, { title: string; itemTitle: string; itemOrg: string; add: string }> = {
  summary: { title: "Summary", itemTitle: "", itemOrg: "", add: "" },
  experience: { title: "Experience", itemTitle: "Job title", itemOrg: "Company", add: "Add job" },
  education: { title: "Education", itemTitle: "Degree", itemOrg: "School", add: "Add school" },
  skills: { title: "Skills", itemTitle: "Group", itemOrg: "Skills", add: "Add skill group" },
  projects: { title: "Projects", itemTitle: "Project name", itemOrg: "Link or client", add: "Add project" },
  certifications: { title: "Certifications", itemTitle: "Certificate", itemOrg: "Issuer", add: "Add certificate" },
  custom: { title: "Other", itemTitle: "Title", itemOrg: "Organization", add: "Add entry" },
};

/** Short random ids; the server only needs them to be unique within the CV. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return Array.from(bytes, (b) => (b % 36).toString(36)).join("");
}

export function newItem(): CvItem {
  return {
    id: newId(),
    title: "",
    org: "",
    location: "",
    start: "",
    end: "",
    current: false,
    bullets: [],
    label: "",
    value: "",
  };
}

export function newSection(kind: SectionKind): CvSection {
  return {
    id: newId(),
    kind,
    title: KIND_INFO[kind].title,
    hidden: false,
    text: "",
    items: kind === "summary" ? [] : [newItem()],
  };
}

/** A fresh CV with the usual sections, starting from the account's details. */
export function newDraft(name = "", email = ""): CvDraft {
  return {
    version: 1,
    template: "classic",
    profile: { fullName: name, headline: "", email, phone: "", location: "", links: [] },
    sections: (["summary", "experience", "education", "skills"] as const).map(newSection),
  };
}

// ---------------------------------------------------------------------------
// Checks. Each returns a message for the user, or null when all is well.
// ---------------------------------------------------------------------------

const DATE = /^\d{4}(-(0[1-9]|1[0-2]))?$/;

export function dateProblem(item: CvItem): string | null {
  for (const value of [item.start, item.end]) {
    if (value && !DATE.test(value)) return "Write dates like 2024 or 2024-03.";
  }
  if (item.current && item.end) return "An ongoing entry has no end date.";
  if (item.start && item.end && item.end < item.start) return "The end date is before the start date.";
  return null;
}

/**
 * The PDF uses Helvetica, which only has Western European letters
 * (Windows-1252). Anything else would print as a wrong character.
 */
const WIN_ANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";

export function unsupportedCharacters(text: string): string[] {
  const found = new Set<string>();
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    const ok = (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || code === 0x0a ||
      WIN_ANSI_EXTRA.includes(char);
    if (!ok) found.add(char);
  }
  return [...found];
}

/** Every piece of text in the CV, for the character check. */
function allText(draft: CvDraft): string {
  const p = draft.profile;
  const parts = [p.fullName, p.headline, p.email, p.phone, p.location, ...p.links];
  for (const s of draft.sections) {
    parts.push(s.title, s.text);
    for (const i of s.items) parts.push(i.title, i.org, i.location, i.label, i.value, ...i.bullets);
  }
  return parts.join("\n");
}

export function draftWarnings(draft: CvDraft): string | null {
  const chars = unsupportedCharacters(allText(draft));
  if (!chars.length) return null;
  return `These characters cannot be printed in the PDF and will look wrong: ${chars.slice(0, 8).join(" ")}`;
}

/** Problems that would make the server refuse the save. */
export function draftProblem(draft: CvDraft): string | null {
  for (const s of draft.sections) {
    for (const i of s.items) {
      const problem = s.kind === "skills" ? null : dateProblem(i);
      if (problem) return `${s.title || KIND_INFO[s.kind].title}: ${problem}`;
    }
  }
  // Fields are capped by maxLength, so this is about the whole CV.
  if (new TextEncoder().encode(JSON.stringify(draft)).length > LIMITS.bytes) {
    return "Your CV is too long. Please shorten it.";
  }
  return null;
}

// ---------------------------------------------------------------------------
// Moving things around.
// ---------------------------------------------------------------------------

export function move<T>(list: T[], index: number, by: -1 | 1): T[] {
  const target = index + by;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
