/** @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccountSettings } from "./account-settings";

const { deleteAccountMock, downloadMock, announceMock } = vi.hoisted(() => ({
  deleteAccountMock: vi.fn(),
  downloadMock: vi.fn(),
  announceMock: vi.fn(),
}));

vi.mock("../lib/account-client", () => ({
  deleteAccount: deleteAccountMock,
  downloadMyData: downloadMock,
}));

vi.mock("@/features/auth/lib/session-sync", () => ({
  announceSignedOut: announceMock,
}));

const replaceMock = vi.fn();

beforeEach(() => {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...window.location, replace: replaceMock },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function fill(password: string, tick: boolean) {
  fireEvent.change(screen.getByLabelText("Your password"), { target: { value: password } });
  if (tick) {
    fireEvent.click(screen.getByRole("checkbox"));
  }
}

describe("AccountSettings", () => {
  it("downloads the data and says so", async () => {
    downloadMock.mockResolvedValueOnce({ ok: true });
    render(<AccountSettings />);

    fireEvent.click(screen.getByRole("button", { name: "Download my data" }));

    expect(await screen.findByText("Your file is downloading.")).toBeInTheDocument();
    expect(downloadMock).toHaveBeenCalledOnce();
  });

  it("shows why a download failed", async () => {
    downloadMock.mockResolvedValueOnce({ ok: false, kind: "failed", message: "We could not collect your data." });
    render(<AccountSettings />);

    fireEvent.click(screen.getByRole("button", { name: "Download my data" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("We could not collect your data.");
  });

  it("needs both the password and the checkbox before deleting", () => {
    render(<AccountSettings />);
    const button = screen.getByRole("button", { name: "Delete my account" });

    expect(button).toBeDisabled();
    fill("Password123!", false);
    expect(button).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(button).toBeEnabled();
  });

  it("deletes, signs out other tabs, and goes to the sign-in page", async () => {
    deleteAccountMock.mockResolvedValueOnce({ ok: true });
    render(<AccountSettings />);

    fill("Password123!", true);
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login?deleted=1"));
    expect(deleteAccountMock).toHaveBeenCalledWith("Password123!");
    expect(announceMock).toHaveBeenCalledOnce();
  });

  it("shows a wrong password and stays on the page", async () => {
    deleteAccountMock.mockResolvedValueOnce({ ok: false, kind: "invalid", message: "Incorrect password." });
    render(<AccountSettings />);

    fill("Wrong123!", true);
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect password.");
    expect(replaceMock).not.toHaveBeenCalled();
    expect(announceMock).not.toHaveBeenCalled();
  });
});
