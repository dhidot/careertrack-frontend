/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  listSteps: vi.fn(),
  addStep: vi.fn(),
  updateStep: vi.fn(),
  removeStep: vi.fn(),
  reorderSteps: vi.fn(),
}));
vi.mock("../lib/career-client", () => api);

const navigateToLogin = vi.fn();
vi.mock("@/features/auth/lib/session-navigation", () => ({ navigateToLogin: () => navigateToLogin() }));

import { StepsPanel } from "./steps-panel";

const APP = "3f6f1d5e-8a39-4c35-9a59-0d3c4a1f2b7c";

function step(id: string, name: string, position: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    name,
    position,
    state: "PENDING" as const,
    scheduledAt: null,
    location: null,
    note: null,
    version: 0,
    createdAt: "2026-11-30T01:00:00Z",
    updatedAt: "2026-11-30T01:00:00Z",
    ...extra,
  };
}

const A = step("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "Psychotest", 0);
const B = step("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "HR interview", 1, {
  scheduledAt: "2026-12-03T02:00:00Z",
  location: "https://meet.example.com/x",
});

const onActivity = vi.fn();
const onApplyStatus = vi.fn();

function renderPanel(status: "APPLIED" | "IN_PROCESS" | "REJECTED" = "APPLIED") {
  return render(
    <StepsPanel applicationId={APP} status={status} onActivity={onActivity} onApplyStatus={onApplyStatus} />
  );
}

beforeEach(() => {
  api.listSteps.mockResolvedValue({ ok: true, data: [A, B] });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("StepsPanel", () => {
  it("lists steps in order with schedule and a safe link", async () => {
    renderPanel();

    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText("Psychotest")).toBeInTheDocument();
    expect(within(items[1]).getByRole("link", { name: "https://meet.example.com/x" })).toHaveAttribute(
      "rel",
      expect.stringContaining("noopener")
    );
  });

  it("never renders a non-http location as a link", async () => {
    api.listSteps.mockResolvedValue({ ok: true, data: [step(A.id, "Interview", 0, { location: "javascript:alert(1)" })] });
    renderPanel();

    expect(await screen.findByText("javascript:alert(1)")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("adds a step after validating the form", async () => {
    const user = userEvent.setup();
    api.addStep.mockResolvedValue({ ok: true, data: step("cccccccc-cccc-4ccc-8ccc-cccccccccccc", "MCU", 2) });
    renderPanel();
    await screen.findByText("Psychotest");

    await user.click(screen.getByRole("button", { name: "Add step" }));
    await user.click(screen.getByRole("button", { name: "Add step" }));
    expect(await screen.findByText("Step name is required")).toBeInTheDocument();
    expect(api.addStep).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Step name"), "  MCU ");
    await user.click(screen.getByRole("button", { name: "Add step" }));

    await waitFor(() =>
      expect(api.addStep).toHaveBeenCalledWith(APP, {
        name: "MCU",
        state: "PENDING",
        scheduledAt: null,
        location: null,
        note: null,
      })
    );
    expect(await screen.findByText("MCU")).toBeInTheDocument();
    expect(onActivity).toHaveBeenCalled();
  });

  it("changes a step's progress and suggests Rejected without changing the status itself", async () => {
    const user = userEvent.setup();
    api.updateStep.mockResolvedValue({ ok: true, data: { ...A, state: "FAILED", version: 1 } });
    onApplyStatus.mockResolvedValue(true);
    renderPanel("IN_PROCESS");
    await screen.findByText("Psychotest");

    await user.selectOptions(screen.getByLabelText("Progress of Psychotest"), "FAILED");

    expect(api.updateStep).toHaveBeenCalledWith(APP, A.id, 0, {
      name: "Psychotest",
      state: "FAILED",
      scheduledAt: null,
      location: null,
      note: null,
    });
    const banner = await screen.findByRole("status");
    expect(banner).toHaveTextContent("Psychotest is now failed");
    expect(onApplyStatus).not.toHaveBeenCalled();

    await user.click(within(banner).getByRole("button", { name: "Mark as Rejected" }));
    expect(onApplyStatus).toHaveBeenCalledWith("REJECTED");
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
  });

  it("does not suggest anything when the status already fits", async () => {
    const user = userEvent.setup();
    api.updateStep.mockResolvedValue({ ok: true, data: { ...A, state: "FAILED", version: 1 } });
    renderPanel("REJECTED");
    await screen.findByText("Psychotest");

    await user.selectOptions(screen.getByLabelText("Progress of Psychotest"), "FAILED");

    await waitFor(() => expect(api.updateStep).toHaveBeenCalled());
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("reorders by sending the complete new order", async () => {
    const user = userEvent.setup();
    api.reorderSteps.mockResolvedValue({
      ok: true,
      data: [
        { ...B, position: 0 },
        { ...A, position: 1 },
      ],
    });
    renderPanel();
    await screen.findByText("Psychotest");

    expect(screen.getByRole("button", { name: "Move Psychotest up" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Move Psychotest down" }));

    expect(api.reorderSteps).toHaveBeenCalledWith(APP, [B.id, A.id]);
    await waitFor(() => {
      const items = screen.getAllByRole("listitem");
      expect(within(items[0]).getByText("HR interview")).toBeInTheDocument();
    });
  });

  it("asks for confirmation before deleting and sends the step version", async () => {
    const user = userEvent.setup();
    api.removeStep.mockResolvedValue({ ok: true, data: null });
    renderPanel();
    await screen.findByText("Psychotest");

    await user.click(screen.getByRole("button", { name: "Delete Psychotest" }));
    expect(api.removeStep).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Delete Psychotest?" }));

    expect(api.removeStep).toHaveBeenCalledWith(APP, A.id, 0);
    await waitFor(() => expect(screen.queryByText("Psychotest")).not.toBeInTheDocument());
  });

  it("explains a conflict and reloads the latest steps", async () => {
    const user = userEvent.setup();
    api.reorderSteps.mockResolvedValue({ ok: false, kind: "conflict", message: "changed" });
    renderPanel();
    await screen.findByText("Psychotest");

    await user.click(screen.getByRole("button", { name: "Move Psychotest down" }));
    expect(await screen.findByText(/changed elsewhere/)).toBeInTheDocument();

    api.listSteps.mockResolvedValue({ ok: true, data: [A, B, step("dddddddd-dddd-4ddd-8ddd-dddddddddddd", "Added in other tab", 2)] });
    await user.click(screen.getByRole("button", { name: "Reload steps" }));

    expect(await screen.findByText("Added in other tab")).toBeInTheDocument();
    expect(screen.queryByText(/changed elsewhere/)).not.toBeInTheDocument();
  });

  it("hides Add step at the 30-step limit", async () => {
    api.listSteps.mockResolvedValue({
      ok: true,
      data: Array.from({ length: 30 }, (_, i) =>
        step(`00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, `Step ${i}`, i)
      ),
    });
    renderPanel();

    expect(await screen.findByText(/limit of 30 steps/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add step" })).not.toBeInTheDocument();
  });
});
