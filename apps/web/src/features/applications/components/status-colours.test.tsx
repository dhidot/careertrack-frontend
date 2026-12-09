/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { eventDot, statusTone } from "../lib/status-tone";
import { APPLICATION_STATUSES } from "../types";
import { CompanyMark } from "./company-mark";
import { StatusBadge } from "./status-badge";

afterEach(cleanup);

describe("status colours", () => {
  it("gives every status its own colour", () => {
    const dots = APPLICATION_STATUSES.map((status) => statusTone[status].dot);
    expect(new Set(dots).size).toBe(APPLICATION_STATUSES.length);
  });

  it("colours a history dot by the new status, or grey", () => {
    expect(eventDot({ toStatus: "OFFER" })).toBe("bg-status-offer");
    expect(eventDot({ toStatus: null })).toBe("bg-muted-foreground/50");
  });

  it("keeps the badge text readable", () => {
    render(<StatusBadge status="IN_PROCESS" />);
    expect(screen.getByText("In process")).toHaveClass("text-status-in-process");
  });

  it("shows the company's first letter", () => {
    const { container } = render(<CompanyMark name=" tokopedia" status="APPLIED" />);
    expect(container.textContent).toBe("T");
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  });
});
