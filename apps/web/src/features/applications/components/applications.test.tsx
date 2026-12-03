/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  listApplications: vi.fn(),
  createApplication: vi.fn(),
  getApplication: vi.fn(),
  getTimeline: vi.fn(),
  changeStatus: vi.fn(),
  setArchived: vi.fn(),
  updateApplication: vi.fn(),
  listNotes: vi.fn(),
  listTemplates: vi.fn(),
  listSteps: vi.fn(),
  addStep: vi.fn(),
  updateStep: vi.fn(),
  removeStep: vi.fn(),
  reorderSteps: vi.fn(),
}));
vi.mock("../lib/career-client", () => api);

const navigateToLogin = vi.fn();
vi.mock("@/features/auth/lib/session-navigation", () => ({ navigateToLogin: () => navigateToLogin() }));

import { ApplicationDetail } from "./application-detail";
import { ApplicationsList } from "./applications-list";

const ID = "3f6f1d5e-8a39-4c35-9a59-0d3c4a1f2b7c";

const summary = {
  id: ID,
  companyName: "Bank B",
  positionTitle: "Backend Engineer",
  status: "APPLIED" as const,
  workMode: "HYBRID" as const,
  location: "Jakarta",
  appliedAt: "2026-11-20",
  archived: false,
  version: 0,
  updatedAt: "2026-11-30T01:00:00Z",
};

const detail = {
  ...summary,
  jobUrl: "https://jobs.example.com/1",
  archivedAt: null,
  createdAt: "2026-11-20T01:00:00Z",
};

function page(items: unknown[]) {
  return { ok: true, data: { items, page: 0, size: 20, totalItems: items.length, totalPages: 1 } };
}

beforeEach(() => {
  api.listSteps.mockResolvedValue({ ok: true, data: [] });
  api.listNotes.mockResolvedValue({ ok: true, data: [] });
  api.listTemplates.mockResolvedValue({ ok: true, data: [] });
  api.getTimeline.mockResolvedValue({
    ok: true,
    data: [{ type: "CREATED", fromStatus: null, toStatus: "APPLIED", occurredAt: "2026-11-20T01:00:00Z" }],
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ApplicationsList", () => {
  it("renders applications as links to their detail page", async () => {
    api.listApplications.mockResolvedValue(page([summary]));

    render(<ApplicationsList />);

    const link = await screen.findByRole("link", { name: /Backend Engineer/ });
    expect(link).toHaveAttribute("href", `/applications/${ID}`);
    expect(within(link).getByText("Bank B · Jakarta · Hybrid")).toBeInTheDocument();
    expect(within(link).getByText("Applied")).toBeInTheDocument();
  });

  it("shows an empty state for a new user", async () => {
    api.listApplications.mockResolvedValue(page([]));

    render(<ApplicationsList />);

    expect(await screen.findByText("No applications yet")).toBeInTheDocument();
  });

  it("validates the form before sending and creates an application", async () => {
    const user = userEvent.setup();
    api.listApplications.mockResolvedValue(page([]));
    api.createApplication.mockResolvedValue({ ok: true, data: detail });

    render(<ApplicationsList />);
    await screen.findByText("No applications yet");

    await user.click(screen.getByRole("button", { name: "Add application" }));
    await user.click(screen.getByRole("button", { name: "Save application" }));

    expect(await screen.findByText("Company is required")).toBeInTheDocument();
    expect(api.createApplication).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Company"), "  Bank B ");
    await user.type(screen.getByLabelText("Position"), "Backend Engineer");
    await user.type(screen.getByLabelText("Job link (optional)"), "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "Save application" }));
    expect(await screen.findByText(/http:\/\/ or https:\/\//)).toBeInTheDocument();
    expect(api.createApplication).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Job link (optional)"));
    await user.click(screen.getByRole("button", { name: "Save application" }));

    await waitFor(() =>
      expect(api.createApplication).toHaveBeenCalledWith({
        companyName: "Bank B",
        positionTitle: "Backend Engineer",
        jobUrl: null,
        location: null,
        workMode: null,
        appliedAt: null,
        status: "WISHLIST",
      })
    );
  });

  it("creates an application from a chosen template", async () => {
    const user = userEvent.setup();
    api.listApplications.mockResolvedValue(page([]));
    api.listTemplates.mockResolvedValue({ ok: true, data: [{ id: ID, name: "Bank", stepNames: ["A", "B"], version: 0 }] });
    api.createApplication.mockResolvedValue({ ok: true, data: detail });

    render(<ApplicationsList />);
    await user.click(await screen.findByRole("button", { name: "Add application" }));
    await user.type(screen.getByLabelText("Company"), "Bank B");
    await user.type(screen.getByLabelText("Position"), "Backend");
    await user.selectOptions(await screen.findByLabelText("Step template (optional)"), ID);
    await user.click(screen.getByRole("button", { name: "Save application" }));

    await waitFor(() =>
      expect(api.createApplication).toHaveBeenCalledWith(expect.objectContaining({ templateId: ID }))
    );
  });

  it("redirects to login when the session has ended", async () => {
    api.listApplications.mockResolvedValue({ ok: false, kind: "unauthenticated", message: "x" });

    render(<ApplicationsList />);

    await waitFor(() => expect(navigateToLogin).toHaveBeenCalled());
  });
});

describe("ApplicationDetail", () => {
  it("shows details, a safe job link and the history", async () => {
    api.getApplication.mockResolvedValue({ ok: true, data: detail });

    render(<ApplicationDetail id={ID} />);

    expect(await screen.findByRole("heading", { name: "Backend Engineer" })).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "https://jobs.example.com/1" });
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(screen.getByText("Added as Applied")).toBeInTheDocument();
  });

  it("never renders a non-http job link", async () => {
    api.getApplication.mockResolvedValue({ ok: true, data: { ...detail, jobUrl: "javascript:alert(1)" } });

    render(<ApplicationDetail id={ID} />);

    await screen.findByRole("heading", { name: "Backend Engineer" });
    expect(screen.queryByRole("link", { name: /javascript/ })).not.toBeInTheDocument();
  });

  it("sends the current version when changing status", async () => {
    const user = userEvent.setup();
    api.getApplication.mockResolvedValue({ ok: true, data: detail });
    api.changeStatus.mockResolvedValue({ ok: true, data: { ...detail, status: "OFFER", version: 1 } });

    render(<ApplicationDetail id={ID} />);
    await screen.findByRole("heading", { name: "Backend Engineer" });

    await user.selectOptions(screen.getByLabelText("Change status"), "OFFER");

    expect(api.changeStatus).toHaveBeenCalledWith(ID, 0, "OFFER");
    expect(await screen.findAllByText("Offer")).not.toHaveLength(0);
  });

  it("explains a conflict and offers to reload the latest version", async () => {
    const user = userEvent.setup();
    api.getApplication.mockResolvedValue({ ok: true, data: detail });
    api.setArchived.mockResolvedValue({
      ok: false,
      kind: "conflict",
      message: "This application was changed elsewhere. Reload and try again.",
    });

    render(<ApplicationDetail id={ID} />);
    await screen.findByRole("heading", { name: "Backend Engineer" });

    await user.click(screen.getByRole("button", { name: "Archive" }));
    expect(await screen.findByText(/changed elsewhere/)).toBeInTheDocument();

    api.getApplication.mockResolvedValue({ ok: true, data: { ...detail, version: 3, companyName: "Bank B2" } });
    await user.click(screen.getByRole("button", { name: "Reload latest" }));

    expect(await screen.findByText("Bank B2")).toBeInTheDocument();
    expect(screen.queryByText(/changed elsewhere/)).not.toBeInTheDocument();
  });

  it("shows not found for missing or foreign applications", async () => {
    api.getApplication.mockResolvedValue({ ok: false, kind: "not-found", message: "Application not found" });

    render(<ApplicationDetail id={ID} />);

    expect(await screen.findByRole("heading", { name: "Application not found" })).toBeInTheDocument();
  });

  it("updates the tracker as soon as a step's progress changes", async () => {
    const user = userEvent.setup();
    const step = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      name: "Psychotest",
      position: 0,
      state: "IN_PROGRESS" as const,
      scheduledAt: null,
      location: null,
      note: null,
      version: 0,
      createdAt: "2026-11-30T01:00:00Z",
      updatedAt: "2026-11-30T01:00:00Z",
    };
    api.getApplication.mockResolvedValue({ ok: true, data: { ...detail, status: "IN_PROCESS" } });
    api.listSteps.mockResolvedValue({ ok: true, data: [step] });
    api.updateStep.mockResolvedValue({ ok: true, data: { ...step, state: "PASSED", version: 1 } });

    render(<ApplicationDetail id={ID} />);

    expect(await screen.findByTestId("tracker-headline")).toHaveTextContent("Step 1 of 1 · Psychotest");

    await user.selectOptions(await screen.findByLabelText("Progress of Psychotest"), "PASSED");

    await waitFor(() => expect(screen.getByTestId("tracker-headline")).toHaveTextContent("All steps done (1/1)"));
  });
});
