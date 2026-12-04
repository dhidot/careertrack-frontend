import type { CvDraft, CvItem } from "./cv-draft";

// Turns the saved draft into what the page shows: empty and hidden parts are
// left out, dates are written out, and **bold** / _italic_ marks become runs.
// Both the HTML preview and the PDF are drawn from this, so they always match.

export type Run = { text: string; bold: boolean; italic: boolean };

export type LayoutEntry = {
  id: string;
  title: string;
  org: string;
  location: string;
  dates: string;
  bullets: Run[][];
};

export type LayoutSection =
  | { id: string; kind: "text"; title: string; paragraphs: Run[][] }
  | { id: string; kind: "entries"; title: string; entries: LayoutEntry[] }
  | { id: string; kind: "skills"; title: string; rows: { id: string; label: string; value: Run[] }[] };

export type CvLayout = {
  name: string;
  headline: string;
  contact: string[];
  sections: LayoutSection[];
};

// ---------------------------------------------------------------------------
// Bold and italic marks.
// ---------------------------------------------------------------------------

const BOLD = /\*\*(.+?)\*\*/g;
// "_word_" only between spaces or punctuation, so snake_case_names and
// e-mail addresses stay as they are.
const ITALIC = /(^|[\s([{"'“‘])_(?=\S)([^_\n]*?\S)_(?=$|[\s.,;:!?)\]}"'”’])/g;

function italicRuns(text: string, bold: boolean): Run[] {
  const runs: Run[] = [];
  let last = 0;
  for (const match of text.matchAll(ITALIC)) {
    const start = (match.index ?? 0) + match[1].length;
    if (start > last) runs.push({ text: text.slice(last, start), bold, italic: false });
    runs.push({ text: match[2], bold, italic: true });
    last = start + match[2].length + 2;
  }
  if (last < text.length) runs.push({ text: text.slice(last), bold, italic: false });
  return runs;
}

/** "Cut **costs** by _half_" → plain, bold, plain, italic. Marks without a partner stay as typed. */
export function parseMarks(text: string): Run[] {
  const runs: Run[] = [];
  let last = 0;
  for (const match of text.matchAll(BOLD)) {
    const start = match.index ?? 0;
    if (start > last) runs.push(...italicRuns(text.slice(last, start), false));
    runs.push(...italicRuns(match[1], true));
    last = start + match[0].length;
  }
  if (last < text.length) runs.push(...italicRuns(text.slice(last), false));
  return runs.filter((run) => run.text.length > 0);
}

// ---------------------------------------------------------------------------
// Dates.
// ---------------------------------------------------------------------------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2024-03" → "Mar 2024", "2024" → "2024". */
export function formatMonth(value: string): string {
  const [year, month] = value.split("-");
  return month ? `${MONTHS[Number(month) - 1]} ${year}` : year;
}

/** "Mar 2024 – Present", "2018 – 2022", or just one side. */
export function formatDates(item: Pick<CvItem, "start" | "end" | "current">): string {
  const start = item.start ? formatMonth(item.start) : "";
  const end = item.current ? "Present" : item.end ? formatMonth(item.end) : "";
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

// ---------------------------------------------------------------------------

const blank = (text: string) => text.trim().length === 0;

/** Links are shown without "https://" and a trailing slash, as people write them on a CV. */
export function displayLink(link: string): string {
  return link.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
}

export function layoutCv(draft: CvDraft): CvLayout {
  const p = draft.profile;
  const contact = [p.email, p.phone, p.location, ...p.links.map(displayLink)]
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  const sections: LayoutSection[] = [];
  for (const s of draft.sections) {
    if (s.hidden) continue;
    const title = s.title.trim();

    if (s.kind === "summary") {
      const paragraphs = s.text.split("\n").filter((line) => !blank(line)).map(parseMarks);
      if (paragraphs.length) sections.push({ id: s.id, kind: "text", title, paragraphs });
      continue;
    }

    if (s.kind === "skills") {
      const rows = s.items
        .filter((i) => !blank(i.label) || !blank(i.value))
        .map((i) => ({ id: i.id, label: i.label.trim(), value: parseMarks(i.value.trim()) }));
      if (rows.length) sections.push({ id: s.id, kind: "skills", title, rows });
      continue;
    }

    const entries = s.items
      .map((i) => ({
        id: i.id,
        title: i.title.trim(),
        org: i.org.trim(),
        location: i.location.trim(),
        dates: formatDates(i),
        bullets: i.bullets.filter((b) => !blank(b)).map((b) => parseMarks(b.trim())),
      }))
      .filter((e) => e.title || e.org || e.location || e.dates || e.bullets.length);
    if (entries.length) sections.push({ id: s.id, kind: "entries", title, entries });
  }

  return { name: p.fullName.trim(), headline: p.headline.trim(), contact, sections };
}

/** "Rina Kartika CV.pdf". Only characters every system accepts in a file name. */
export function pdfFileName(name: string): string {
  const clean = name.replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return `${clean ? `${clean} ` : ""}CV.pdf`;
}
