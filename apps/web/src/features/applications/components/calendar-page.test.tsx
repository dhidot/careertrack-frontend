/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

const api = vi.hoisted(() => ({ getCalendar: vi.fn() }));
vi.mock("../lib/career-client", () => api);

const navigateToLogin = vi.fn();
vi.mock("@/features/auth/lib/session-navigation", () => ({ navigateToLogin: () => navigateToLogin() }));

import { CalendarPage } from "./calendar-page";

const APP = "3f6f1d5e-8a39-4c35-9a59-0d3c4a1f2b7c";

function step(n: number, at: Date, state = "PENDING") {
  return {
    applicationId: APP,
    companyName: "Bank B",
    positionTitle: "Backend",
    stepId: `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa${n}`,
    stepName: `Step ${n}`,
    state,
    scheduledAt: at.toISOString(),
    location: null,
  };
}

const ok = (items: unknown[], truncated = false) => ({ ok: true, data: { items, truncated } });
const cell = (day: string) => document.querySelector<HTMLElement>(`[data-day="${day}"]`)!;
const monthTable = () => screen.findByRole("table", { hidden: true });

async function show() {
  render(<CalendarPage />);
  await monthTable();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 3, 10, 0) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("CalendarPage", () => {
  it("loads the shown weeks and puts a step on its local day, linked to its application", async () => {
    api.getCalendar.mockResolvedValue(ok([step(1, new Date(2026, 11, 10, 9, 0), "PASSED")]));
    await show();

    expect(api.getCalendar).toHaveBeenCalledWith(new Date(2026, 10, 30), new Date(2027, 0, 4));
    const link = within(cell("2026-12-10")).getByRole("link", { hidden: true });
    expect(link).toHaveAttribute("href", `/applications/${APP}`);
    expect(link).toHaveTextContent("Step 1");
    expect(link).toHaveTextContent("Passed");
    expect(cell("2026-12-03")).toHaveAttribute("aria-current", "date");
    expect(screen.getByRole("list", { name: /Schedule for/ })).toHaveTextContent("Step 1");
  });

  it("expands a day that has many steps", async () => {
    api.getCalendar.mockResolvedValue(ok([1, 2, 3, 4, 5].map((n) => step(n, new Date(2026, 11, 10, 8 + n)))));
    await show();

    const day = within(cell("2026-12-10"));
    expect(day.getAllByRole("link")).toHaveLength(3);
    fireEvent.click(day.getByRole("button", { name: "+2 more" }));
    expect(day.getAllByRole("link")).toHaveLength(5);
  });

  it("moves between months and back to today", async () => {
    api.getCalendar.mockResolvedValue(ok([]));
    await show();
    expect(screen.getByText(/Nothing scheduled this month/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    await monthTable();
    expect(cell("2027-01-15")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    await monthTable();
    expect(cell("2026-12-03")).toHaveAttribute("aria-current", "date");
  });

  it("ignores a slow answer for a month the user already left", async () => {
    let answerFirst: (value: unknown) => void = () => {};
    api.getCalendar
      .mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce(ok([]));
    render(<CalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    await monthTable();
    await act(async () => answerFirst(ok([step(1, new Date(2027, 0, 2, 9))])));

    expect(screen.queryByText("Step 1")).not.toBeInTheDocument();
  });

  it("offers a retry after an error and says when the list was cut", async () => {
    api.getCalendar
      .mockResolvedValueOnce({ ok: false, kind: "unavailable", message: "Down" })
      .mockResolvedValueOnce(ok([step(1, new Date(2026, 11, 10, 9))], true));
    render(<CalendarPage />);
    expect(await screen.findByText("Down")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await monthTable();
    expect(screen.getByText(/Only the earliest 1/)).toBeInTheDocument();
  });

  it("goes to login when the session has ended", async () => {
    api.getCalendar.mockResolvedValue({ ok: false, kind: "unauthenticated", message: "x" });
    render(<CalendarPage />);
    await act(async () => {});
    expect(navigateToLogin).toHaveBeenCalled();
  });
});
