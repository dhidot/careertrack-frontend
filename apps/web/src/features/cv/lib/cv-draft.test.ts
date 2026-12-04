import { describe, expect, it } from "vitest";

import {
  LIMITS,
  dateProblem,
  draftProblem,
  draftSchema,
  draftWarnings,
  move,
  newDraft,
  newItem,
  newSection,
  unsupportedCharacters,
} from "./cv-draft";

describe("cv-draft", () => {
  it("starts a CV with the usual sections and the account details", () => {
    const draft = newDraft("rina", "rina@example.com");

    expect(draftSchema.safeParse(draft).success).toBe(true);
    expect(draft.profile.fullName).toBe("rina");
    expect(draft.profile.email).toBe("rina@example.com");
    expect(draft.sections.map((s) => s.kind)).toEqual(["summary", "experience", "education", "skills"]);
    expect(draft.sections[0].items).toEqual([]);
    expect(draft.sections[1].items).toHaveLength(1);
  });

  it("makes ids the server accepts, without repeats", () => {
    const ids = new Set(Array.from({ length: 200 }, () => newSection("custom").id));

    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{1,24}$/);
  });

  it("checks dates like the server", () => {
    const item = (start: string, end: string, current = false) => ({ ...newItem(), start, end, current });

    expect(dateProblem(item("2024", "2024-03"))).toBeNull();
    expect(dateProblem(item("", ""))).toBeNull();
    expect(dateProblem(item("2024-13", ""))).toMatch(/like 2024/);
    expect(dateProblem(item("03/2024", ""))).toMatch(/like 2024/);
    expect(dateProblem(item("2024", "2023-12"))).toMatch(/before the start/);
    expect(dateProblem(item("2024", "2025", true))).toMatch(/ongoing/i);
  });

  it("names the section with a broken date, and ignores dates in skills", () => {
    const draft = newDraft();
    draft.sections[1].items[0].start = "soon";
    expect(draftProblem(draft)).toMatch(/^Experience: /);

    const skills = newDraft();
    skills.sections[3].items[0].start = "soon";
    expect(draftProblem(skills)).toBeNull();
  });

  it("refuses a CV that is too large as a whole", () => {
    const draft = newDraft();
    draft.sections = Array.from({ length: 2 }, () => ({
      ...newSection("experience"),
      items: Array.from({ length: LIMITS.items }, () => ({
        ...newItem(),
        bullets: Array.from({ length: LIMITS.bullets }, () => "x".repeat(LIMITS.line)),
      })),
    }));

    expect(draftProblem(draft)).toMatch(/too long/);
  });

  it("finds characters Helvetica cannot print", () => {
    expect(unsupportedCharacters("Café – “quoted” €5\nnext")).toEqual([]);
    expect(unsupportedCharacters("Rocket 🚀 and 日本")).toEqual(["🚀", "日", "本"]);

    const draft = newDraft("Rina 🚀");
    expect(draftWarnings(draft)).toMatch(/🚀/);
    expect(draftWarnings(newDraft("Rina"))).toBeNull();
  });

  it("moves an entry and stops at the ends", () => {
    expect(move(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(move(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    const list = ["a", "b"];
    expect(move(list, 0, -1)).toBe(list);
    expect(move(list, 1, 1)).toBe(list);
  });
});
