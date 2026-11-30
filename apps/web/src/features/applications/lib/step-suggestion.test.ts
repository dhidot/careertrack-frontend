import { describe, expect, it } from "vitest";

import { fromLocalInput, suggestStatus, toLocalInput } from "./step-suggestion";

describe("suggestStatus", () => {
  it("suggests Rejected when a step fails on an open application", () => {
    expect(suggestStatus("FAILED", "APPLIED")).toBe("REJECTED");
    expect(suggestStatus("FAILED", "IN_PROCESS")).toBe("REJECTED");
  });

  it("suggests In process when a step starts or passes before the process began", () => {
    expect(suggestStatus("IN_PROGRESS", "APPLIED")).toBe("IN_PROCESS");
    expect(suggestStatus("PASSED", "WISHLIST")).toBe("IN_PROCESS");
  });

  it("suggests nothing when the status already fits or the application is closed", () => {
    expect(suggestStatus("PASSED", "IN_PROCESS")).toBeNull();
    expect(suggestStatus("FAILED", "REJECTED")).toBeNull();
    expect(suggestStatus("FAILED", "OFFER")).toBeNull();
    expect(suggestStatus("FAILED", "ACCEPTED")).toBeNull();
    expect(suggestStatus("SKIPPED", "APPLIED")).toBeNull();
    expect(suggestStatus("PENDING", "APPLIED")).toBeNull();
  });
});

describe("datetime-local conversion", () => {
  it("round-trips through the browser timezone", () => {
    const iso = "2026-12-03T02:00:00.000Z";
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
  });

  it("treats empty and invalid values as no schedule", () => {
    expect(toLocalInput(null)).toBe("");
    expect(toLocalInput("nonsense")).toBe("");
    expect(fromLocalInput("")).toBeNull();
  });
});
