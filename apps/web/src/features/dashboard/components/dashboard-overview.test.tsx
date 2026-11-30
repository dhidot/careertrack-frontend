/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

import type { DashboardData } from "@/features/applications/types";
import { DashboardOverview } from "./dashboard-overview";

const NOW = new Date("2026-11-30T09:00:00Z");
const APP = "3f6f1d5e-8a39-4c35-9a59-0d3c4a1f2b7c";
const STATUSES = ["WISHLIST", "APPLIED", "IN_PROCESS", "OFFER", "ACCEPTED", "REJECTED", "WITHDRAWN"] as const;

function data(overrides: Partial<DashboardData> = {}): DashboardData {
  const counts = [1, 4, 2, 1, 0, 3, 0];
  return {
    pipeline: STATUSES.map((status, i) => ({ status, count: counts[i] })),
    active: 11,
    inProgress: 6,
    offers: 1,
    appliedLast7Days: 3,
    response: { sent: 10, responded: 6, rate: 0.6 },
    upcoming: [
      {
        applicationId: APP,
        companyName: "Bank B",
        positionTitle: "Backend Engineer",
        stepId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        stepName: "HR interview",
        state: "PENDING",
        scheduledAt: "2026-12-02T02:00:00Z",
        location: "https://meet.example.com/x",
      },
    ],
    upcomingTotal: 3,
    upcomingDays: 14,
    recentActivity: [
      {
        applicationId: APP,
        companyName: "Bank B",
        positionTitle: "Backend Engineer",
        type: "STATUS_CHANGED",
        fromStatus: "APPLIED",
        toStatus: "IN_PROCESS",
        occurredAt: "2026-11-30T06:00:00Z",
      },
    ],
    ...overrides,
  };
}

afterEach(cleanup);

describe("DashboardOverview", () => {
  it("greets the user and links to adding and the board", () => {
    render(<DashboardOverview data={data()} username="dhito" now={NOW} />);

    expect(screen.getByText("Welcome back, dhito")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add application" })).toHaveAttribute("href", "/applications");
    expect(screen.getByRole("link", { name: "Open board" })).toHaveAttribute("href", "/applications/board");
    expect(screen.queryByText("Demo data")).not.toBeInTheDocument();
  });

  it("shows the headline numbers from the API", () => {
    render(<DashboardOverview data={data()} now={NOW} />);

    expect(screen.getByText("11")).toBeInTheDocument();
    expect(screen.getByText("3 sent in the last 7 days")).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
    expect(screen.getByText("6 of 10 sent got a reply")).toBeInTheDocument();
  });

  it("shows a dash, not 0%, when nothing was sent yet", () => {
    render(
      <DashboardOverview
        data={data({ response: { sent: 0, responded: 0, rate: null }, active: 2 })}
        now={NOW}
      />
    );

    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("No applications sent yet")).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  it("draws one bar per status with its count as text", () => {
    render(<DashboardOverview data={data()} now={NOW} />);

    const pipeline = screen.getByRole("region", { name: "Pipeline" });
    const rows = within(pipeline).getAllByRole("listitem");
    expect(rows).toHaveLength(7);
    expect(within(rows[1]).getByText("Applied")).toBeInTheDocument();
    expect(within(rows[1]).getByText("4")).toBeInTheDocument();
    // Longest bar = largest count; empty statuses draw no bar.
    expect((rows[1].querySelector("[style]") as HTMLElement).style.width).toBe("100%");
    expect(rows[4].querySelector("[style]")).toBeNull();
  });

  it("lists upcoming steps with a link to the application and a safe location link", () => {
    render(<DashboardOverview data={data()} now={NOW} />);

    const upcoming = screen.getByRole("region", { name: "Upcoming" });
    expect(within(upcoming).getByRole("link", { name: "HR interview" })).toHaveAttribute("href", `/applications/${APP}`);
    expect(within(upcoming).getByText("Bank B · Backend Engineer")).toBeInTheDocument();
    expect(within(upcoming).getByRole("link", { name: "https://meet.example.com/x" })).toHaveAttribute(
      "rel",
      expect.stringContaining("noopener")
    );
    expect(within(upcoming).getByText("+2 more in the next 14 days")).toBeInTheDocument();
  });

  it("never renders a non-http location as a link", () => {
    const item = { ...data().upcoming[0], location: "javascript:alert(1)" };
    render(<DashboardOverview data={data({ upcoming: [item], upcomingTotal: 1 })} now={NOW} />);

    const upcoming = screen.getByRole("region", { name: "Upcoming" });
    expect(within(upcoming).getByText("javascript:alert(1)")).toBeInTheDocument();
    expect(within(upcoming).queryByRole("link", { name: /javascript/ })).not.toBeInTheDocument();
  });

  it("describes recent activity with the company and a relative time", () => {
    render(<DashboardOverview data={data()} now={NOW} />);

    const activity = screen.getByRole("region", { name: "Recent activity" });
    expect(within(activity).getByText("Status: Applied → In process")).toBeInTheDocument();
    expect(within(activity).getByText(/Bank B · Backend Engineer · 3 hours ago/)).toBeInTheDocument();
    expect(within(activity).getByRole("link")).toHaveAttribute("href", `/applications/${APP}`);
  });

  it("shows friendly empty sections", () => {
    render(<DashboardOverview data={data({ upcoming: [], upcomingTotal: 0, recentActivity: [] })} now={NOW} />);

    expect(screen.getByText(/Nothing scheduled/)).toBeInTheDocument();
    expect(screen.getByText("No activity yet.")).toBeInTheDocument();
  });

  it("welcomes a brand-new user instead of showing zeros", () => {
    render(
      <DashboardOverview
        data={data({
          pipeline: STATUSES.map((status) => ({ status, count: 0 })),
          active: 0,
          inProgress: 0,
          offers: 0,
          appliedLast7Days: 0,
          response: { sent: 0, responded: 0, rate: null },
          upcoming: [],
          upcomingTotal: 0,
          recentActivity: [],
        })}
        now={NOW}
      />
    );

    expect(screen.getByTestId("dashboard-empty-state")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your first application" })).toHaveAttribute("href", "/applications");
    expect(screen.queryByRole("region", { name: "Pipeline" })).not.toBeInTheDocument();
  });
});
