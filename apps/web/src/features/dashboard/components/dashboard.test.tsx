/** @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({ getDashboard: vi.fn() }));
vi.mock("@/features/applications/lib/career-client", () => api);

const navigateToLogin = vi.fn();
vi.mock("@/features/auth/lib/session-navigation", () => ({ navigateToLogin: () => navigateToLogin() }));

import { Dashboard } from "./dashboard";

const STATUSES = ["WISHLIST", "APPLIED", "IN_PROCESS", "OFFER", "ACCEPTED", "REJECTED", "WITHDRAWN"];

const ready = {
  ok: true,
  data: {
    pipeline: STATUSES.map((status) => ({ status, count: status === "APPLIED" ? 2 : 0 })),
    active: 2,
    inProgress: 2,
    offers: 0,
    appliedLast7Days: 2,
    response: { sent: 2, responded: 0, rate: 0 },
    upcoming: [],
    upcomingTotal: 0,
    upcomingDays: 14,
    recentActivity: [],
  },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Dashboard", () => {
  it("shows the skeleton, then the real numbers", async () => {
    api.getDashboard.mockResolvedValue(ready);
    render(<Dashboard username="dhito" />);

    // Skeleton blocks while loading.
    expect(document.querySelector(".animate-pulse")).not.toBeNull();
    expect(await screen.findByText("Welcome back, dhito")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
  });

  it("offers a retry when loading fails", async () => {
    api.getDashboard.mockResolvedValueOnce({ ok: false, kind: "unavailable", message: "Service is temporarily unavailable." });
    render(<Dashboard />);

    expect(await screen.findByRole("alert")).toHaveTextContent("temporarily unavailable");

    api.getDashboard.mockResolvedValueOnce(ready);
    await act(async () => screen.getByRole("button", { name: "Try again" }).click());
    expect(await screen.findByText("Pipeline")).toBeInTheDocument();
  });

  it("keeps showing the last numbers if a background refresh fails", async () => {
    api.getDashboard.mockResolvedValueOnce(ready);
    render(<Dashboard />);
    await screen.findByText("Pipeline");

    api.getDashboard.mockResolvedValueOnce({ ok: false, kind: "unavailable", message: "down" });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });

    await waitFor(() => expect(api.getDashboard).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Pipeline")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("redirects to login when the session has ended", async () => {
    api.getDashboard.mockResolvedValue({ ok: false, kind: "unauthenticated", message: "x" });
    render(<Dashboard />);

    await waitFor(() => expect(navigateToLogin).toHaveBeenCalled());
  });
});
