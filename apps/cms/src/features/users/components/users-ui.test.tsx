/** @vitest-environment jsdom */

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  goTo: vi.fn(),
  recoverSession: vi.fn(),
  call: vi.fn(),
  cookie: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }) }));
vi.mock("@/features/auth/lib/session-client", () => mocks);
vi.mock("@/features/auth/lib/upstream", () => ({ ACCESS_COOKIE: "a", call: mocks.call }));

import { loadAudit, loadUser, loadUsers } from "../lib/admin-api";
import { formatDate, parseListParams, type User } from "../lib/types";
import { AuditList } from "./shared";
import { UserActions } from "./user-actions";

const USER: User = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  username: "jane",
  email: "jane@example.com",
  role: "USER",
  status: "ACTIVE",
  emailVerified: true,
  createdAt: "2026-12-02T10:00:00Z",
};
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  mocks.cookie.mockReturnValue({ value: "a.b.c" });
});
afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  mocks.call.mockReset();
  vi.unstubAllGlobals();
});

async function suspend(reason: string) {
  const ui = userEvent.setup();
  render(<UserActions user={USER} />);
  await ui.click(screen.getByRole("button", { name: "Blokir user" }));
  if (reason) await ui.type(screen.getByLabelText("Alasan"), reason);
  await ui.click(screen.getByRole("button", { name: "Ya, blokir user" }));
}

it("suspends only after a reason and a confirmation", async () => {
  fetchMock.mockResolvedValue(reply(200));
  await suspend("");
  expect(screen.getByRole("alert").textContent).toBe("Isi alasannya dulu.");
  expect(fetchMock).not.toHaveBeenCalled();
  cleanup();

  await suspend("spam");
  expect((await screen.findByRole("status")).textContent).toBe("User sudah diblokir.");
  expect(mocks.refresh).toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledOnce();
});

it("renews an expired session and tries once more", async () => {
  fetchMock.mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(200));
  mocks.recoverSession.mockResolvedValue("ok");
  await suspend("spam");
  await screen.findByRole("status");
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("goes to login when the session is over", async () => {
  fetchMock.mockResolvedValue(reply(401));
  mocks.recoverSession.mockResolvedValue("unauthenticated");
  await suspend("spam");
  await waitFor(() => expect(mocks.goTo).toHaveBeenCalledWith("/login"));
});

it("keeps the form open and shows the server's message on failure", async () => {
  fetchMock.mockResolvedValue(reply(409, { message: "Muat ulang halaman." }));
  await suspend("spam");
  expect((await screen.findByRole("alert")).textContent).toBe("Muat ulang halaman.");
  expect(screen.getByLabelText("Alasan")).toHaveProperty("value", "spam");
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it.each([
  [{}, ["Blokir user", "Keluarkan dari semua perangkat"]],
  [{ status: "SUSPENDED" }, ["Aktifkan lagi"]],
  [{ status: "SUSPENDED", emailVerified: false }, []],
  [{ status: "PENDING_VERIFICATION", emailVerified: false }, []],
  [{ role: "ADMIN" }, []],
] as [Partial<User>, string[]][])("offers the right actions, case %#", (change, expected) => {
  render(<UserActions user={{ ...USER, ...change }} />);
  expect(screen.queryAllByRole("button").map((button) => button.textContent)).toEqual(expected);
});

it("shows reasons as plain text", () => {
  render(
    <AuditList
      showTarget
      events={[{
        id: "1", actorUsername: "boss", action: "USER_SUSPENDED", targetUserId: USER.id,
        targetUsername: "jane", reason: "<img src=x>", createdAt: "2026-12-02T10:00:00Z",
      }]}
    />
  );
  expect(document.querySelector("img")).toBeNull();
  expect(screen.getByText("Alasan: <img src=x>")).toBeTruthy();
  expect(screen.getByRole("link").getAttribute("href")).toBe(`/users/${USER.id}`);
});

it("ignores bad URL parameters and formats dates in WIB", () => {
  expect(parseListParams({ page: "-1", status: "X", query: ["a", "b"] })).toEqual({ page: 1, status: null, query: "a" });
  expect(parseListParams({ page: "3", status: "ACTIVE" })).toEqual({ page: 3, status: "ACTIVE", query: "" });
  expect(formatDate("2026-12-02T10:00:00Z")).toContain("17.00 WIB");
  expect(formatDate(null)).toBe("-");
});

it("loads data and encodes the search", async () => {
  mocks.call.mockResolvedValue(reply(200, { data: { items: [USER], page: 0, totalItems: 1, totalPages: 1 } }));
  const result = await loadUsers({ query: "a&status=X", status: "ACTIVE", page: 2 });
  expect(result.status).toBe("ok");
  expect(mocks.call.mock.calls[0][1]).toBe("/api/admin/users?page=1&size=20&query=a%26status%3DX&status=ACTIVE");
});

it.each([
  [404, "not-found"],
  [429, "rate-limited"],
  [403, "unavailable"],
  [200, "unavailable"],
])("treats reply %i as %s", async (status, expected) => {
  mocks.call.mockResolvedValue(reply(status));
  expect((await loadUser(USER.id)).status).toBe(expected);
});

it("does not call the gateway without a session", async () => {
  mocks.cookie.mockReturnValue(undefined);
  expect((await loadAudit({ page: 1 })).status).toBe("unavailable");
  expect(mocks.call).not.toHaveBeenCalled();
});
