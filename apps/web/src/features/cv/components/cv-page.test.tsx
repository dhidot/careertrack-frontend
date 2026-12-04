/** @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ getCv: vi.fn(), uploadCv: vi.fn(), downloadCv: vi.fn(), deleteCv: vi.fn() }));
vi.mock("../lib/cv-client", () => api);
const checkCv = vi.hoisted(() => vi.fn());
vi.mock("../lib/cv-rules", async (original) => ({ ...(await original<object>()), checkCv }));
const navigateToLogin = vi.fn();
vi.mock("@/features/auth/lib/session-navigation", () => ({ navigateToLogin: () => navigateToLogin() }));

import { CvPage } from "./cv-page";

const CV = { id: "a", fileName: "CV.pdf", sizeBytes: 2048, uploadedAt: "2026-12-04T01:00:00Z" };
const file = new File(["%PDF-1.7"], "New.pdf", { type: "application/pdf" });

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("CvPage", () => {
  it("links to the CV builder", async () => {
    api.getCv.mockResolvedValue({ ok: true, data: null });
    render(<CvPage />);

    expect(await screen.findByRole("link", { name: "Build your CV in the app" })).toHaveAttribute("href", "/cv/builder");
  });

  it("uploads the first CV", async () => {
    const user = userEvent.setup();
    api.getCv.mockResolvedValue({ ok: true, data: null });
    api.uploadCv.mockResolvedValue({ ok: true, data: CV });
    checkCv.mockResolvedValue(null);
    render(<CvPage />);
    await screen.findByRole("button", { name: "Upload CV" });
    await user.upload(screen.getByLabelText("CV file"), file);

    expect(await screen.findByRole("heading", { name: "CV.pdf" })).toBeInTheDocument();
    expect(screen.getByText("Your CV was saved.")).toBeInTheDocument();
  });

  it("does not send a file that fails the checks", async () => {
    const user = userEvent.setup();
    api.getCv.mockResolvedValue({ ok: true, data: null });
    checkCv.mockResolvedValue("Only PDF files are accepted.");
    render(<CvPage />);
    await screen.findByRole("button", { name: "Upload CV" });
    await user.upload(screen.getByLabelText("CV file"), file);

    expect(await screen.findByText("Only PDF files are accepted.")).toBeInTheDocument();
    expect(api.uploadCv).not.toHaveBeenCalled();
  });

  it("shows the limit message and reloads the real state after a failed upload", async () => {
    const user = userEvent.setup();
    api.getCv.mockResolvedValue({ ok: true, data: CV });
    api.uploadCv.mockResolvedValue({ ok: false, kind: "failed", message: "At most 5 times a day" });
    checkCv.mockResolvedValue(null);
    render(<CvPage />);
    await screen.findByRole("heading", { name: "CV.pdf" });
    await user.upload(screen.getByLabelText("CV file"), file);

    expect(await screen.findByText("At most 5 times a day")).toBeInTheDocument();
    await waitFor(() => expect(api.getCv).toHaveBeenCalledTimes(2));
  });

  it("warns before replacing and deletes only after confirmation", async () => {
    const user = userEvent.setup();
    api.getCv.mockResolvedValue({ ok: true, data: CV });
    api.deleteCv.mockResolvedValue({ ok: true, data: true });
    render(<CvPage />);
    await user.click(await screen.findByRole("button", { name: "Replace" }));
    expect(screen.getByText(/deleted permanently once the new one is saved/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(api.deleteCv).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    expect(api.deleteCv).toHaveBeenCalledWith("a");
    expect(await screen.findByRole("button", { name: "Upload CV" })).toBeInTheDocument();
  });

  it("goes to login when the session has ended", async () => {
    api.getCv.mockResolvedValue({ ok: false, kind: "unauthenticated", message: "x" });
    render(<CvPage />);
    await waitFor(() => expect(navigateToLogin).toHaveBeenCalled());
  });
});
