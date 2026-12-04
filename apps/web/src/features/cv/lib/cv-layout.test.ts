import { describe, expect, it } from "vitest";

import { newDraft, newItem, newSection } from "./cv-draft";
import { displayLink, formatDates, layoutCv, parseMarks, pdfFileName } from "./cv-layout";

const plain = (text: string) => ({ text, bold: false, italic: false });

describe("parseMarks", () => {
  it("reads bold and italic", () => {
    expect(parseMarks("Cut **costs** by _half_.")).toEqual([
      plain("Cut "),
      { text: "costs", bold: true, italic: false },
      plain(" by "),
      { text: "half", bold: false, italic: true },
      plain("."),
    ]);
  });

  it("reads italic inside bold", () => {
    expect(parseMarks("**very _big_ win**")).toEqual([
      { text: "very ", bold: true, italic: false },
      { text: "big", bold: true, italic: true },
      { text: " win", bold: true, italic: false },
    ]);
  });

  it("leaves underscores in names, emails and lone marks alone", () => {
    expect(parseMarks("snake_case_name")).toEqual([plain("snake_case_name")]);
    expect(parseMarks("rina_k@example.com and my_site_")).toEqual([plain("rina_k@example.com and my_site_")]);
    expect(parseMarks("a ** b")).toEqual([plain("a ** b")]);
    expect(parseMarks("_ spaced _")).toEqual([plain("_ spaced _")]);
  });

  it("handles marks at the edges", () => {
    expect(parseMarks("**Bold**")).toEqual([{ text: "Bold", bold: true, italic: false }]);
    expect(parseMarks("_one_ _two_")).toEqual([
      { text: "one", bold: false, italic: true },
      plain(" "),
      { text: "two", bold: false, italic: true },
    ]);
  });
});

describe("formatDates", () => {
  it("writes the range like a CV", () => {
    expect(formatDates({ start: "2024-03", end: "", current: true })).toBe("Mar 2024 – Present");
    expect(formatDates({ start: "2018", end: "2022", current: false })).toBe("2018 – 2022");
    expect(formatDates({ start: "", end: "2025-12", current: false })).toBe("Dec 2025");
    expect(formatDates({ start: "2025", end: "", current: false })).toBe("2025");
    expect(formatDates({ start: "", end: "", current: false })).toBe("");
  });
});

describe("layoutCv", () => {
  it("leaves out hidden and empty parts", () => {
    const draft = newDraft("  Rina  ", "rina@example.com");
    draft.profile.links = ["https://www.github.com/rina/", "  "];
    draft.sections[0].text = "First line\n\n  \nSecond **line**";
    draft.sections[1].items[0] = { ...newItem(), title: "Engineer", start: "2024-03", current: true, bullets: ["Did it", " "] };
    // Education has one empty item and should disappear.
    draft.sections[3].items[0] = { ...newItem(), label: "Languages", value: "Java" };
    draft.sections.push({ ...newSection("projects"), hidden: true, items: [{ ...newItem(), title: "Hidden" }] });

    const layout = layoutCv(draft);

    expect(layout.name).toBe("Rina");
    expect(layout.contact).toEqual(["rina@example.com", "github.com/rina"]);
    expect(layout.sections.map((s) => s.title)).toEqual(["Summary", "Experience", "Skills"]);

    const [summary, experience, skills] = layout.sections;
    expect(summary.kind === "text" && summary.paragraphs).toHaveLength(2);
    expect(experience.kind === "entries" && experience.entries[0]).toMatchObject({
      title: "Engineer",
      dates: "Mar 2024 – Present",
      bullets: [[plain("Did it")]],
    });
    expect(skills.kind === "skills" && skills.rows[0]).toMatchObject({ label: "Languages", value: [plain("Java")] });
  });

  it("keeps the user's order", () => {
    const draft = newDraft("Rina");
    draft.sections = [
      { ...newSection("skills"), items: [{ ...newItem(), label: "A", value: "B" }] },
      { ...newSection("summary"), text: "Hi" },
    ];

    expect(layoutCv(draft).sections.map((s) => s.kind)).toEqual(["skills", "text"]);
  });
});

describe("file names", () => {
  it("names the PDF after the person, safely", () => {
    expect(pdfFileName("Rina Kartika")).toBe("Rina Kartika CV.pdf");
    expect(pdfFileName("  ")).toBe("CV.pdf");
    expect(pdfFileName("A/B\\C:*?")).toBe("A B C CV.pdf");
    expect(pdfFileName("Zoë Müller")).toBe("Zoë Müller CV.pdf");
  });

  it("shows links without the scheme", () => {
    expect(displayLink("https://linkedin.com/in/rina/")).toBe("linkedin.com/in/rina");
    expect(displayLink("github.com/rina")).toBe("github.com/rina");
  });
});
