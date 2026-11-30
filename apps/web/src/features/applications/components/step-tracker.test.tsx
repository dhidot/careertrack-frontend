/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import type { Step, StepState } from "../types";
import { StepTracker } from "./step-tracker";

function steps(...items: [string, StepState][]): Step[] {
  return items.map(([name, state], i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    name,
    position: i,
    state,
    scheduledAt: i === 2 ? "2026-12-03T02:00:00Z" : null,
    location: null,
    note: null,
    version: 0,
    createdAt: "2026-11-30T00:00:00Z",
    updatedAt: "2026-11-30T00:00:00Z",
  }));
}

afterEach(cleanup);

function marks() {
  return Array.from(document.querySelectorAll("[data-mark]")).map((el) => el.getAttribute("data-mark"));
}

describe("StepTracker", () => {
  it("shows where you are now: blue current step, green passed steps", () => {
    render(
      <StepTracker
        steps={steps(["Psychotest", "PASSED"], ["HR interview", "PASSED"], ["User interview", "IN_PROGRESS"], ["MCU", "PENDING"])}
      />
    );

    const headline = screen.getByTestId("tracker-headline");
    expect(headline).toHaveTextContent("Step 3 of 4 · User interview");
    expect(headline.className).toContain("text-step-current");
    expect(marks()).toEqual(["passed", "passed", "current", "upcoming"]);
    // Not colour-only: screen readers hear the state of every step.
    expect(screen.getByText("(current step)", { exact: false })).toBeInTheDocument();
    expect(screen.getAllByText("(passed)", { exact: false })).toHaveLength(2);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  });

  it("shows a failed step in red and stops there", () => {
    render(<StepTracker steps={steps(["Psychotest", "PASSED"], ["HR interview", "FAILED"], ["User interview", "PENDING"])} />);

    const headline = screen.getByTestId("tracker-headline");
    expect(headline).toHaveTextContent("Stopped at HR interview");
    expect(headline.className).toContain("text-step-failed");
    expect(marks()).toEqual(["passed", "failed", "upcoming"]);
  });

  it("shows the next step when nothing is in progress", () => {
    render(<StepTracker steps={steps(["Psychotest", "PASSED"], ["HR interview", "PENDING"])} />);

    expect(screen.getByTestId("tracker-headline")).toHaveTextContent("Next: HR interview (step 2 of 2)");
    expect(marks()).toEqual(["passed", "current"]);
  });

  it("celebrates in green when every step is done", () => {
    render(<StepTracker steps={steps(["Psychotest", "PASSED"], ["MCU", "SKIPPED"])} />);

    const headline = screen.getByTestId("tracker-headline");
    expect(headline).toHaveTextContent("All steps done (2/2)");
    expect(headline.className).toContain("text-step-passed");
  });

  it("invites adding steps when there are none", () => {
    render(<StepTracker steps={[]} />);

    expect(screen.getByText(/track where you are/)).toBeInTheDocument();
  });
});
