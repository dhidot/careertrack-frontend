/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ getCvDraft: vi.fn(), saveCvDraft: vi.fn() }));
vi.mock("../lib/cv-client", () => api);
const navigateToLogin = vi.fn();
vi.mock("@/features/auth/lib/session-navigation", () => ({ navigateToLogin: () => navigateToLogin() }));
vi.mock("@/features/auth/components/auth-provider", () => ({
  useAuth: () => ({ user: { username: "rina", email: "rina@example.com" } }),
}));

import { newDraft, type CvDraft } from "../lib/cv-draft";
import { CvBuilder, SAVE_DELAY_MS } from "./cv-builder";

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

function setup() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

async function waitForSave() {
  await act(async () => {
    vi.advanceTimersByTime(SAVE_DELAY_MS);
  });
}

function saved(call = 0): { revision: number; content: CvDraft } {
  const [revision, content] = api.saveCvDraft.mock.calls[call];
  return { revision, content };
}

const existing = () => {
  const draft = newDraft("Rina K", "rina@example.com");
  return { content: draft, revision: 3, updatedAt: "2026-12-04T01:00:00Z" };
};

describe("CvBuilder", () => {
  it("starts a new CV from the account and saves it once the user stops typing", async () => {
    const user = setup();
    api.getCvDraft.mockResolvedValue({ ok: true, data: null });
    api.saveCvDraft.mockResolvedValue({ ok: true, data: { revision: 1, updatedAt: "now" } });
    render(<CvBuilder />);

    const name = await screen.findByLabelText("Full name");
    expect(name).toHaveValue("rina");
    expect(screen.getByLabelText("Email")).toHaveValue("rina@example.com");
    // Nothing is saved until the user changes something.
    await waitForSave();
    expect(api.saveCvDraft).not.toHaveBeenCalled();

    await user.type(name, " Kartika");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await waitForSave();

    expect(api.saveCvDraft).toHaveBeenCalledTimes(1);
    expect(saved().revision).toBe(0);
    expect(saved().content.profile.fullName).toBe("rina Kartika");
    expect(await screen.findByText("All changes saved")).toBeInTheDocument();
  });

  it("sends the last revision it received with every save", async () => {
    const user = setup();
    api.getCvDraft.mockResolvedValue({ ok: true, data: existing() });
    api.saveCvDraft
      .mockResolvedValueOnce({ ok: true, data: { revision: 4, updatedAt: "now" } })
      .mockResolvedValueOnce({ ok: true, data: { revision: 5, updatedAt: "now" } });
    render(<CvBuilder />);

    await user.type(await screen.findByLabelText("Headline"), "Engineer");
    await waitForSave();
    await user.type(screen.getByLabelText("Phone"), "0812");
    await waitForSave();

    expect(saved(0).revision).toBe(3);
    expect(saved(1).revision).toBe(4);
    expect(saved(1).content.profile.phone).toBe("0812");
  });

  it("stops saving when the CV was changed elsewhere, and reloads on request", async () => {
    const user = setup();
    api.getCvDraft.mockResolvedValue({ ok: true, data: existing() });
    api.saveCvDraft.mockResolvedValue({ ok: false, kind: "stale", message: "Your CV was changed in another tab." });
    render(<CvBuilder />);

    await user.type(await screen.findByLabelText("Headline"), "A");
    await waitForSave();
    expect(await screen.findByText(/changed in another tab/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("Phone"), "1");
    await waitForSave();
    expect(api.saveCvDraft).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Reload" }));
    expect(api.getCvDraft).toHaveBeenCalledTimes(2);
    expect(await screen.findByLabelText("Headline")).toHaveValue("");
  });

  it("sends changes made during a save right after it, with the new revision", async () => {
    const user = setup();
    api.getCvDraft.mockResolvedValue({ ok: true, data: existing() });
    let finish: (value: unknown) => void = () => {};
    api.saveCvDraft
      .mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
      .mockResolvedValueOnce({ ok: true, data: { revision: 5, updatedAt: "now" } });
    render(<CvBuilder />);

    await user.type(await screen.findByLabelText("Headline"), "A");
    await waitForSave();
    expect(screen.getByText("Saving…")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Phone"), "1");
    await waitForSave();
    expect(api.saveCvDraft).toHaveBeenCalledTimes(1);

    await act(async () => finish({ ok: true, data: { revision: 4, updatedAt: "now" } }));

    expect(api.saveCvDraft).toHaveBeenCalledTimes(2);
    expect(saved(1).revision).toBe(4);
    expect(saved(1).content.profile.phone).toBe("1");
    expect(await screen.findByText("All changes saved")).toBeInTheDocument();
  });

  it("does not send a broken date, and says what to fix", async () => {
    const user = setup();
    api.getCvDraft.mockResolvedValue({ ok: true, data: existing() });
    render(<CvBuilder />);

    await user.type((await screen.findAllByLabelText("Start"))[0], "soon");
    await waitForSave();

    expect(api.saveCvDraft).not.toHaveBeenCalled();
    expect(screen.getAllByText(/Write dates like 2024 or 2024-03/).length).toBeGreaterThan(0);
  });

  it("offers a retry when a save fails", async () => {
    const user = setup();
    api.getCvDraft.mockResolvedValue({ ok: true, data: existing() });
    api.saveCvDraft
      .mockResolvedValueOnce({ ok: false, kind: "failed", message: "Unable to reach the server." })
      .mockResolvedValueOnce({ ok: true, data: { revision: 4, updatedAt: "now" } });
    render(<CvBuilder />);

    await user.type(await screen.findByLabelText("Headline"), "A");
    await waitForSave();
    await user.click(await screen.findByRole("button", { name: "Retry" }));

    expect(api.saveCvDraft).toHaveBeenCalledTimes(2);
    expect(saved(1).revision).toBe(3);
    expect(await screen.findByText("All changes saved")).toBeInTheDocument();
  });

  it("moves, hides, adds and deletes sections", async () => {
    const user = setup();
    api.getCvDraft.mockResolvedValue({ ok: true, data: existing() });
    api.saveCvDraft.mockResolvedValue({ ok: true, data: { revision: 4, updatedAt: "now" } });
    render(<CvBuilder />);

    await user.click(await screen.findByRole("button", { name: "Move Education up" }));
    await user.click(screen.getAllByRole("button", { name: "Hide from PDF" })[0]);
    await user.selectOptions(screen.getByLabelText("New section"), "projects");
    await user.click(screen.getByRole("button", { name: "Add section" }));
    await user.click(screen.getByRole("button", { name: "Delete Skills" }));
    await user.click(within(screen.getByRole("alert")).getByRole("button", { name: "Delete section" }));
    await waitForSave();

    const content = saved(api.saveCvDraft.mock.calls.length - 1).content;
    expect(content.sections.map((s) => s.kind)).toEqual(["summary", "education", "experience", "projects"]);
    expect(content.sections[0].hidden).toBe(true);
  });

  it("adds points to a job and marks it ongoing", async () => {
    const user = setup();
    api.getCvDraft.mockResolvedValue({ ok: true, data: existing() });
    api.saveCvDraft.mockResolvedValue({ ok: true, data: { revision: 4, updatedAt: "now" } });
    render(<CvBuilder />);

    await user.type((await screen.findAllByLabelText("Job title"))[0], "Engineer");
    await user.click(screen.getAllByRole("button", { name: "Add point" })[0]);
    await user.type(screen.getByLabelText("Point 1"), "Cut response time by **70%**");
    await user.click(screen.getAllByLabelText(/Ongoing/)[0]);
    await waitForSave();

    const job = saved(api.saveCvDraft.mock.calls.length - 1).content.sections[1].items[0];
    expect(job.title).toBe("Engineer");
    expect(job.bullets).toEqual(["Cut response time by **70%**"]);
    expect(job.current).toBe(true);
  });

  it("sends the user to sign in when the session has ended", async () => {
    api.getCvDraft.mockResolvedValue({ ok: false, kind: "unauthenticated", message: "" });
    render(<CvBuilder />);

    await vi.waitFor(() => expect(navigateToLogin).toHaveBeenCalled());
  });
});
