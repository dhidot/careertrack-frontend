/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { ProgressChip } from "./progress-chip";

afterEach(cleanup);

describe("ProgressChip", () => {
  it.each([
    [{ kind: "ACTIVE", stepName: "HR interview", stepIndex: 1, done: 1, total: 3 }, "HR interview · 1/3", "bg-step-current"],
    [{ kind: "NEXT", stepName: "MCU", stepIndex: 2, done: 2, total: 3 }, "Next: MCU · 2/3", "bg-step-current"],
    [{ kind: "STOPPED", stepName: "Coding test", stepIndex: 0, done: 0, total: 2 }, "Stopped at Coding test", "bg-step-failed"],
    [{ kind: "COMPLETE", stepName: null, stepIndex: -1, done: 2, total: 2 }, "All steps done · 2/2", "bg-step-passed"],
  ] as const)("renders %o", (progress, text, colour) => {
    const { container } = render(<ProgressChip progress={progress} />);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(container.querySelector(`.${colour}`)).not.toBeNull();
  });

  it("renders nothing without steps", () => {
    const { container } = render(<ProgressChip progress={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
