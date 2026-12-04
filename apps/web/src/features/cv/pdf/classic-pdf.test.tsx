/** @vitest-environment node */

import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";

import { newDraft, newItem, newSection } from "../lib/cv-draft";
import { layoutCv } from "../lib/cv-layout";
import { ClassicDocument } from "./classic-pdf";

function sample() {
  const draft = newDraft("Rina Kartika", "rina@example.com");
  draft.profile.headline = "Backend Engineer";
  draft.profile.links = ["github.com/rina-example"];
  draft.sections[0].text = "Backend engineer who builds **reliable APIs**.";
  draft.sections[1].items = Array.from({ length: 12 }, (_, i) => ({
    ...newItem(),
    title: `Engineer ${i + 1}`,
    org: "PT Contoh",
    location: "Jakarta",
    start: "2020-01",
    end: "2021-06",
    bullets: ["Built a service handling **40k requests/day**.", "Wrote _integration_ tests.", "Café – “quoted” €5"],
  }));
  draft.sections.push({ ...newSection("projects"), items: [{ ...newItem(), title: "CareerTrack", start: "2026" }] });
  return draft;
}

describe("Classic PDF", () => {
  it("makes a real PDF, several pages long for a long CV", async () => {
    const buffer = await renderToBuffer(<ClassicDocument layout={layoutCv(sample())} />);
    const text = buffer.toString("latin1");

    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    // Built-in fonts only: nothing is embedded or downloaded.
    expect(text).toContain("/BaseFont /Helvetica");
    expect(text).not.toContain("/FontFile");
    expect((text.match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
    // Far under the 2 MB limit of My CV.
    expect(buffer.length).toBeLessThan(100_000);
  });

  it("makes a PDF from an empty CV", async () => {
    const buffer = await renderToBuffer(<ClassicDocument layout={layoutCv(newDraft())} />);

    expect(buffer.toString("latin1").startsWith("%PDF-")).toBe(true);
  });
});
