import { describe, expect, it } from "vitest";

import { sectionTitle } from "./app-header";

describe("sectionTitle", () => {
  it("names the page from its path", () => {
    expect(sectionTitle("/dashboard")).toBe("Overview");
    expect(sectionTitle("/applications")).toBe("Applications");
    expect(sectionTitle("/applications/board")).toBe("Applications");
    expect(sectionTitle("/applications/4dbc7860-ffec-4e96-a27b-28b21139fd24")).toBe("Applications");
    expect(sectionTitle("/calendar")).toBe("Calendar");
    expect(sectionTitle("/cv")).toBe("My CV");
    expect(sectionTitle("/settings")).toBe("Account settings");
  });

  it("does not match a page that only starts with the same letters", () => {
    expect(sectionTitle("/cvs")).toBe("CareerTrack");
    expect(sectionTitle(null)).toBe("CareerTrack");
  });
});
