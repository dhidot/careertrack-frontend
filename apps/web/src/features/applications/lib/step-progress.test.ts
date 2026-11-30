import { describe, expect, it } from "vitest";

import type { Step, StepState } from "../types";
import { stepProgress } from "./step-progress";

function steps(...states: StepState[]): Step[] {
  return states.map((state, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    name: `Step ${i + 1}`,
    position: i,
    state,
    scheduledAt: null,
    location: null,
    note: null,
    version: 0,
    createdAt: "2026-11-30T00:00:00Z",
    updatedAt: "2026-11-30T00:00:00Z",
  }));
}

describe("stepProgress", () => {
  it("is empty without steps", () => {
    expect(stepProgress([])).toEqual({ kind: "empty" });
  });

  it("shows the step in progress as current", () => {
    const p = stepProgress(steps("PASSED", "PASSED", "IN_PROGRESS", "PENDING", "PENDING"));
    expect(p.kind).toBe("active");
    if (p.kind !== "active") return;
    expect(p.current.name).toBe("Step 3");
    expect(p.index).toBe(2);
    expect(p.done).toBe(2);
    expect(p.marks).toEqual(["passed", "passed", "current", "upcoming", "upcoming"]);
  });

  it("picks the earliest step when several are in progress", () => {
    const p = stepProgress(steps("IN_PROGRESS", "IN_PROGRESS"));
    expect(p.kind === "active" && p.index).toBe(0);
    expect(p.kind === "active" && p.marks).toEqual(["current", "upcoming"]);
  });

  it("shows the first step not started as next when nothing is in progress", () => {
    const p = stepProgress(steps("PASSED", "SKIPPED", "PENDING", "PENDING"));
    expect(p.kind).toBe("next");
    if (p.kind !== "next") return;
    expect(p.current.name).toBe("Step 3");
    expect(p.done).toBe(2);
    expect(p.marks).toEqual(["passed", "skipped", "current", "upcoming"]);
  });

  it("stops at the first failed step, even if a later step is in progress", () => {
    const p = stepProgress(steps("PASSED", "FAILED", "IN_PROGRESS", "FAILED"));
    expect(p.kind).toBe("stopped");
    if (p.kind !== "stopped") return;
    expect(p.failed.name).toBe("Step 2");
    expect(p.marks).toEqual(["passed", "failed", "upcoming", "failed"]);
    expect(p.marks).not.toContain("current");
  });

  it("is complete when every step passed or was skipped", () => {
    const p = stepProgress(steps("PASSED", "SKIPPED", "PASSED"));
    expect(p).toEqual({ kind: "complete", total: 3, marks: ["passed", "skipped", "passed"] });
  });
});
