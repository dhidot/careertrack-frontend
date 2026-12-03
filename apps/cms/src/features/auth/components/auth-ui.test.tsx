/** @vitest-environment jsdom */

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  goTo: vi.fn(),
  reloadPage: vi.fn(),
  recoverSession: vi.fn(),
  signOut: vi.fn(),
  getServerSession: vi.fn(),
  getTwoFactorStatus: vi.fn(),
  usePathname: () => "/",
}));
vi.mock("../lib/session-client", () => mocks);
vi.mock("../lib/session-server", () => mocks);
vi.mock("@/features/two-factor/lib/status", () => mocks);
vi.mock("next/navigation", () => mocks);
vi.mock("./admin-theme-toggle", () => ({ AdminThemeToggle: () => null }));

import { LoginForm } from "./login-form";
import { SessionGuard } from "./session-guard";
import { SessionRecovery } from "./session-recovery";
import { SignOutButton } from "./sign-out-button";

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

async function submit() {
  const ui = userEvent.setup();
  render(<LoginForm />);
  await ui.type(screen.getByLabelText("Email"), "boss@example.com");
  await ui.type(screen.getByLabelText("Password"), "secret");
  await ui.click(screen.getByRole("button", { name: "Masuk" }));
}

it("opens the panel after signing in", async () => {
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  await submit();
  await waitFor(() => expect(mocks.goTo).toHaveBeenCalledWith("/"));
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
    email: "boss@example.com",
    password: "secret",
  });
});

it("shows the server's message and lets the admin try again", async () => {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ message: "Email atau password salah." }), { status: 401 })
  );
  await submit();
  expect((await screen.findByRole("alert")).textContent).toBe("Email atau password salah.");
  expect(screen.getByRole("button", { name: "Masuk" })).toHaveProperty("disabled", false);
  expect(mocks.goTo).not.toHaveBeenCalled();
});

it("has no sign-up link, asks for both fields and can show the password", async () => {
  const ui = userEvent.setup();
  render(<LoginForm />);
  expect(screen.queryByRole("link")).toBeNull();
  await ui.click(screen.getByRole("button", { name: "Masuk" }));
  expect(screen.getByRole("alert").textContent).toBe("Isi email dan password.");
  expect(fetchMock).not.toHaveBeenCalled();
  await ui.click(screen.getByRole("button", { name: "Lihat password" }));
  expect(screen.getByLabelText("Password").getAttribute("type")).toBe("text");
});

it("shows admin content only to an administrator", async () => {
  mocks.getServerSession.mockResolvedValue({ status: "authenticated", user: { username: "boss" } });
  mocks.getTwoFactorStatus.mockResolvedValue({ required: true, enrolled: true, verified: true });
  render(await SessionGuard({ children: "rahasia" }));
  expect(screen.getByText("rahasia")).toBeTruthy();
  cleanup();

  for (const status of ["forbidden", "unavailable"]) {
    mocks.getServerSession.mockResolvedValue({ status });
    render(await SessionGuard({ children: "rahasia" }));
    expect(screen.queryByText("rahasia")).toBeNull();
    cleanup();
  }

  mocks.getServerSession.mockResolvedValue({ status: "unauthenticated" });
  mocks.recoverSession.mockResolvedValue("ok");
  render(await SessionGuard({ children: "rahasia" }));
  expect(screen.queryByText("rahasia")).toBeNull();
  await waitFor(() => expect(mocks.reloadPage).toHaveBeenCalled());
});

it("goes to the login page when the session cannot be renewed", async () => {
  mocks.recoverSession.mockResolvedValue("unauthenticated");
  render(<SessionRecovery />);
  await waitFor(() => expect(mocks.goTo).toHaveBeenCalledWith("/login"));
  expect(mocks.reloadPage).not.toHaveBeenCalled();
});

it("recovery stays put when Auth is down", async () => {
  mocks.recoverSession.mockResolvedValue("unavailable");
  render(<SessionRecovery />);
  expect(await screen.findByText("Layanan sedang bermasalah")).toBeTruthy();
  expect(mocks.goTo).not.toHaveBeenCalled();
});

it("reports a failed sign-out", async () => {
  mocks.signOut.mockResolvedValue(false);
  render(<SignOutButton />);
  await userEvent.click(screen.getByRole("button"));
  expect((await screen.findByRole("alert")).textContent).toContain("Gagal keluar");
  expect(mocks.goTo).not.toHaveBeenCalled();
});

it.each([
  [{ required: false, enrolled: false, verified: false }, true],
  [{ required: true, enrolled: false, verified: false }, false],
  [{ required: true, enrolled: true, verified: false }, false],
  [{ required: false, enrolled: true, verified: false }, false],
  [{ required: false, enrolled: true, verified: true }, true],
  [null, false],
])("second step %o shows content: %s", async (status, shown) => {
  mocks.getServerSession.mockResolvedValue({ status: "authenticated", user: { username: "boss" } });
  mocks.getTwoFactorStatus.mockResolvedValue(status);
  render(await SessionGuard({ children: "rahasia" }));
  expect(screen.queryByText("rahasia") !== null).toBe(shown);
});
