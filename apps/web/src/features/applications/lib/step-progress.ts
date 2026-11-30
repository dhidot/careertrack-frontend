import type { Step } from "../types";

/** How one step is drawn in the progress tracker. */
export type StepMark = "passed" | "skipped" | "current" | "failed" | "upcoming";

export type StepProgress =
  | { kind: "empty" }
  /** A step is in progress. */
  | { kind: "active"; current: Step; index: number; total: number; done: number; marks: StepMark[] }
  /** Nothing in progress: waiting for the next step that has not started. */
  | { kind: "next"; current: Step; index: number; total: number; done: number; marks: StepMark[] }
  /** A step failed: the process stopped there. */
  | { kind: "stopped"; failed: Step; index: number; total: number; done: number; marks: StepMark[] }
  | { kind: "complete"; total: number; marks: StepMark[] };

/**
 * Where the application currently is, derived from its ordered steps.
 *
 * 1. A failed step stops the process: the first failed step is shown, later
 *    steps are not "next" any more.
 * 2. Otherwise the first step in progress is the current one.
 * 3. Otherwise the first step not started yet is next.
 * 4. Otherwise (all passed or skipped) the steps are complete.
 *
 * Passed and skipped steps count as done.
 */
export function stepProgress(steps: Step[]): StepProgress {
  if (steps.length === 0) {
    return { kind: "empty" };
  }

  const total = steps.length;
  const done = steps.filter((s) => s.state === "PASSED" || s.state === "SKIPPED").length;

  const base = (s: Step): StepMark =>
    s.state === "PASSED" ? "passed" : s.state === "SKIPPED" ? "skipped" : s.state === "FAILED" ? "failed" : "upcoming";

  const failedIndex = steps.findIndex((s) => s.state === "FAILED");
  if (failedIndex >= 0) {
    // In-progress steps after a failure are not "current" any more.
    const marks = steps.map((s) => (s.state === "IN_PROGRESS" ? "upcoming" : base(s)));
    return { kind: "stopped", failed: steps[failedIndex], index: failedIndex, total, done, marks };
  }

  const activeIndex = steps.findIndex((s) => s.state === "IN_PROGRESS");
  const nextIndex = activeIndex >= 0 ? activeIndex : steps.findIndex((s) => s.state === "PENDING");

  if (nextIndex < 0) {
    return { kind: "complete", total, marks: steps.map(base) };
  }

  const marks = steps.map((s, i) => (i === nextIndex ? "current" : base(s)));
  return {
    kind: activeIndex >= 0 ? "active" : "next",
    current: steps[nextIndex],
    index: nextIndex,
    total,
    done,
    marks,
  };
}
