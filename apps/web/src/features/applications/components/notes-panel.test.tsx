/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ listNotes: vi.fn(), addNote: vi.fn(), updateNote: vi.fn(), removeNote: vi.fn() }));
vi.mock("../lib/career-client", () => api);

const navigateToLogin = vi.fn();
vi.mock("@/features/auth/lib/session-navigation", () => ({ navigateToLogin: () => navigateToLogin() }));

import { NotesPanel } from "./notes-panel";

const APP = "3f6f1d5e-8a39-4c35-9a59-0d3c4a1f2b7c";
const note = (id: string, body: string, version = 0) => ({
  id, body, version, createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:00:00Z",
});
const A = note("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "First note");
const onWritingChange = vi.fn();
const renderPanel = () => render(<NotesPanel applicationId={APP} onWritingChange={onWritingChange} />);

beforeEach(() => {
  api.listNotes.mockResolvedValue({ ok: true, data: [A] });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("NotesPanel", () => {
  it("shows notes as plain text, never HTML", async () => {
    api.listNotes.mockResolvedValue({ ok: true, data: [note(A.id, "<img src=x onerror=alert(1)>")] });
    renderPanel();
    expect(await screen.findByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });

  it("shows an empty state", async () => {
    api.listNotes.mockResolvedValue({ ok: true, data: [] });
    renderPanel();
    expect(await screen.findByText("No notes yet.")).toBeInTheDocument();
  });

  it("rejects blank text, then adds the trimmed note on top", async () => {
    const user = userEvent.setup();
    api.addNote.mockResolvedValue({ ok: true, data: note("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "New") });
    renderPanel();
    await user.click(await screen.findByRole("button", { name: "Add note" }));
    expect(onWritingChange).toHaveBeenLastCalledWith(true);
    await user.type(screen.getByLabelText("New note"), "   ");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(screen.getByText("Write something first")).toBeInTheDocument();
    expect(api.addNote).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("New note"), "New ");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() => expect(api.addNote).toHaveBeenCalledWith(APP, "New"));
    const items = await screen.findAllByRole("listitem");
    expect(items[0]).toHaveTextContent("New");
    expect(items[1]).toHaveTextContent("First note");
    expect(onWritingChange).toHaveBeenLastCalledWith(false);
  });

  it("keeps the text when saving fails", async () => {
    const user = userEvent.setup();
    api.addNote.mockResolvedValue({ ok: false, kind: "unavailable", message: "Try later" });
    renderPanel();
    await user.click(await screen.findByRole("button", { name: "Add note" }));
    await user.type(screen.getByLabelText("New note"), "Draft");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(await screen.findByText("Try later")).toBeInTheDocument();
    expect(screen.getByLabelText("New note")).toHaveValue("Draft");
  });

  it("edits with the version and marks it as edited", async () => {
    const user = userEvent.setup();
    api.updateNote.mockResolvedValue({ ok: true, data: note(A.id, "Changed", 1) });
    renderPanel();
    await user.click(await screen.findByRole("button", { name: /^Edit note/ }));
    await user.clear(screen.getByLabelText("Edit note"));
    await user.type(screen.getByLabelText("Edit note"), "Changed");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() => expect(api.updateNote).toHaveBeenCalledWith(APP, A.id, 0, "Changed"));
    expect(await screen.findByText("Changed")).toBeInTheDocument();
    expect(screen.getByText(/edited/)).toBeInTheDocument();
  });

  it("keeps the edit text on a conflict until the user reloads", async () => {
    const user = userEvent.setup();
    api.updateNote.mockResolvedValue({ ok: false, kind: "conflict", message: "x" });
    renderPanel();
    await user.click(await screen.findByRole("button", { name: /^Edit note/ }));
    await user.type(screen.getByLabelText("Edit note"), " mine");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(await screen.findByText(/Copy your text first/)).toBeInTheDocument();
    expect(screen.getByLabelText("Edit note")).toHaveValue("First note mine");
    api.listNotes.mockResolvedValue({ ok: true, data: [note(A.id, "Theirs", 1)] });
    await user.click(screen.getByRole("button", { name: "Reload notes" }));
    expect(await screen.findByText("Theirs")).toBeInTheDocument();
  });

  it("deletes only after confirmation", async () => {
    const user = userEvent.setup();
    api.removeNote.mockResolvedValue({ ok: true, data: null });
    renderPanel();
    await user.click(await screen.findByRole("button", { name: /^Delete note/ }));
    expect(api.removeNote).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));
    await waitFor(() => expect(api.removeNote).toHaveBeenCalledWith(APP, A.id, 0));
    expect(await screen.findByText("No notes yet.")).toBeInTheDocument();
  });

  it("offers a retry when loading fails", async () => {
    const user = userEvent.setup();
    api.listNotes.mockResolvedValueOnce({ ok: false, kind: "unavailable", message: "Down" });
    renderPanel();
    expect(await screen.findByText("Down")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reload notes" }));
    expect(await screen.findByText("First note")).toBeInTheDocument();
  });

  it("goes to login when the session has ended", async () => {
    api.listNotes.mockResolvedValue({ ok: false, kind: "unauthenticated", message: "x" });
    renderPanel();
    await waitFor(() => expect(navigateToLogin).toHaveBeenCalled());
  });
});
