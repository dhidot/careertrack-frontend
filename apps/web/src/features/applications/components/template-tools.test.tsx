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

import { TemplateTools } from "./template-tools";

const onApply = vi.fn();
const show = (stepNames: string[]) => render(<TemplateTools stepNames={stepNames} busy={false} onApply={onApply} />);

describe("TemplateTools", () => {
  it("previews and applies a template", async () => {
    const user = userEvent.setup();
    onApply.mockResolvedValue(true);
    show([]);
    expect(screen.queryByRole("button", { name: "Save as template" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Use template" }));
    await user.selectOptions(await screen.findByLabelText("Template"), BANK.id);
    expect(screen.getByText("Adds: Psychotest → HR interview")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add these steps" }));
    expect(onApply).toHaveBeenCalledWith(BANK.id);
    expect(await screen.findByRole("button", { name: "Use template" })).toBeInTheDocument();
  });

  it("blocks a template that would pass the step limit", async () => {
    const user = userEvent.setup();
    show(Array.from({ length: 29 }, (_, i) => `S${i}`));
    await user.click(screen.getByRole("button", { name: "Use template" }));
    await user.selectOptions(await screen.findByLabelText("Template"), BANK.id);
    expect(screen.getByText(/Too many steps/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add these steps" })).toBeDisabled();
  });

  it("links to the templates page when there are none", async () => {
    const user = userEvent.setup();
    api.listTemplates.mockResolvedValue({ ok: true, data: [] });
    show([]);
    await user.click(screen.getByRole("button", { name: "Use template" }));
    expect(await screen.findByRole("link", { name: "Create one" })).toHaveAttribute("href", "/templates");
  });

  it("saves the current steps as a template", async () => {
    const user = userEvent.setup();
    api.createTemplate.mockResolvedValue({ ok: true, data: { ...BANK, name: "Mine" } });
    show(["A", "B"]);
    await user.click(screen.getByRole("button", { name: "Save as template" }));
    await user.type(screen.getByLabelText("Template name"), " Mine ");
    await user.click(screen.getByRole("button", { name: "Save template" }));
    await waitFor(() => expect(api.createTemplate).toHaveBeenCalledWith({ name: "Mine", stepNames: ["A", "B"] }));
    expect(await screen.findByText('Saved as template "Mine".')).toBeInTheDocument();
  });
});
