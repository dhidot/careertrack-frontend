/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  listTemplates: vi.fn(),
  createTemplate: vi.fn(),
  updateTemplate: vi.fn(),
  removeTemplate: vi.fn(),
}));
vi.mock("../lib/career-client", () => api);

const navigateToLogin = vi.fn();
vi.mock("@/features/auth/lib/session-navigation", () => ({ navigateToLogin: () => navigateToLogin() }));

const BANK = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  name: "Bank",
  stepNames: ["Psychotest", "HR interview"],
  version: 0,
  createdAt: "2026-12-03T02:00:00Z",
  updatedAt: "2026-12-03T02:00:00Z",
};

beforeEach(() => {
  api.listTemplates.mockResolvedValue({ ok: true, data: [BANK] });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

import { TemplatesPage } from "./templates-page";

describe("TemplatesPage", () => {
  it("lists templates with their steps", async () => {
    render(<TemplatesPage />);
    expect(await screen.findByRole("heading", { name: "Bank" })).toBeInTheDocument();
    expect(screen.getByText("HR interview")).toBeInTheDocument();
  });

  it("validates, then creates from lines and keeps the list sorted", async () => {
    const user = userEvent.setup();
    api.createTemplate.mockResolvedValue({
      ok: true,
      data: { ...BANK, id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Agency", stepNames: ["A", "B"] },
    });
    render(<TemplatesPage />);
    await user.click(await screen.findByRole("button", { name: "Add template" }));
    await user.click(screen.getByRole("button", { name: "Save template" }));
    expect(screen.getByText("Template name is required")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Template name"), " Agency ");
    await user.click(screen.getByRole("button", { name: "Save template" }));
    expect(screen.getByText("Add at least one step")).toBeInTheDocument();
    expect(api.createTemplate).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Steps, one per line"), " A {enter}{enter}B");
    await user.click(screen.getByRole("button", { name: "Save template" }));
    await waitFor(() => expect(api.createTemplate).toHaveBeenCalledWith({ name: "Agency", stepNames: ["A", "B"] }));
    await waitFor(() =>
      expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Agency", "Bank"])
    );
  });

  it("keeps the form open when the name is taken", async () => {
    const user = userEvent.setup();
    api.createTemplate.mockResolvedValue({ ok: false, kind: "invalid", message: "You already have a template with this name" });
    render(<TemplatesPage />);
    await user.click(await screen.findByRole("button", { name: "Add template" }));
    await user.type(screen.getByLabelText("Template name"), "bank");
    await user.type(screen.getByLabelText("Steps, one per line"), "A");
    await user.click(screen.getByRole("button", { name: "Save template" }));
    expect(await screen.findByText("You already have a template with this name")).toBeInTheDocument();
    expect(screen.getByLabelText("Template name")).toHaveValue("bank");
  });

  it("edits with the version and keeps the text on a conflict", async () => {
    const user = userEvent.setup();
    api.updateTemplate.mockResolvedValue({ ok: false, kind: "conflict", message: "x" });
    render(<TemplatesPage />);
    await user.click(await screen.findByRole("button", { name: "Edit Bank" }));
    await user.type(screen.getByLabelText("Steps, one per line"), "{enter}MCU");
    await user.click(screen.getByRole("button", { name: "Save template" }));
    await waitFor(() =>
      expect(api.updateTemplate).toHaveBeenCalledWith(BANK.id, 0, {
        name: "Bank",
        stepNames: ["Psychotest", "HR interview", "MCU"],
      })
    );
    expect(await screen.findByText(/Copy your text first/)).toBeInTheDocument();
    expect(screen.getByLabelText("Steps, one per line")).toHaveValue("Psychotest\nHR interview\nMCU");
  });

  it("deletes only after confirmation", async () => {
    const user = userEvent.setup();
    api.removeTemplate.mockResolvedValue({ ok: true, data: null });
    render(<TemplatesPage />);
    await user.click(await screen.findByRole("button", { name: "Delete Bank" }));
    expect(api.removeTemplate).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));
    await waitFor(() => expect(api.removeTemplate).toHaveBeenCalledWith(BANK.id, 0));
    expect(await screen.findByText(/No templates yet/)).toBeInTheDocument();
  });
});
