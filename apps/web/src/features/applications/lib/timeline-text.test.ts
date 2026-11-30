import { describe, expect, it } from "vitest";

import { describeEvent, timeFromNow } from "./timeline-text";

const NOW = new Date("2026-11-30T09:00:00Z");

describe("timeline text", () => {
  it("describes status and step events", () => {
    expect(describeEvent({ type: "STATUS_CHANGED", fromStatus: "APPLIED", toStatus: "OFFER" })).toBe(
      "Status: Applied → Offer"
    );
    expect(
      describeEvent({ type: "STEP_STATE_CHANGED", stepName: "Psychotest", fromStepState: "PENDING", toStepState: "PASSED" })
    ).toBe("Psychotest: Not started → Passed");
    expect(describeEvent({ type: "STEP_REMOVED", stepName: "MCU" })).toBe("Step removed: MCU");
  });

  it("formats relative times", () => {
    expect(timeFromNow("2026-11-30T08:59:40Z", NOW)).toMatch(/now/);
    expect(timeFromNow("2026-11-30T06:00:00Z", NOW)).toBe("3 hours ago");
    expect(timeFromNow("2026-11-29T09:00:00Z", NOW)).toBe("yesterday");
    expect(timeFromNow("2026-12-02T09:00:00Z", NOW)).toBe("in 2 days");
    expect(timeFromNow("not a date", NOW)).toBe("");
  });
});
