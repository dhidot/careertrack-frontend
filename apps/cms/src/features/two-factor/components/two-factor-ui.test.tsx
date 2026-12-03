/** @vitest-environment jsdom */

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  goTo: vi.fn(),
  reloadPage: vi.fn(),
  recoverSession: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/features/auth/lib/session-client", () => mocks);

import { TwoFactorGate } from "./two-factor-gate";

const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const sent = () => fetchMock.mock.calls.map(([url, options]) => [url, JSON.parse(String(options?.body))]);

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

async function enter(code: string, label = "Kode 6 angka", button = "Lanjut") {
  const ui = userEvent.setup();
  await ui.clear(screen.getByLabelText(label));
  await ui.type(screen.getByLabelText(label), code);
  await ui.click(screen.getByRole("button", { name: button }));
}

it("opens the page after the right code", async () => {
  fetchMock.mockResolvedValue(reply(200));
  render(<TwoFactorGate enrolled />);
  await enter("123 456");
  await waitFor(() => expect(mocks.reloadPage).toHaveBeenCalled());
  expect(sent()).toEqual([["/api/v1/2fa/verify", { code: "123456" }]]);
});

it("explains wrong and incomplete codes", async () => {
  fetchMock.mockResolvedValue(reply(400, { message: "Kode salah" }));
  render(<TwoFactorGate enrolled />);
  await enter("12345");
  expect(screen.getByRole("alert").textContent).toContain("6 angka");
  expect(fetchMock).not.toHaveBeenCalled();
  await enter("123456");
  await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Kode salah"));
  expect(mocks.reloadPage).not.toHaveBeenCalled();
});

it("accepts a recovery code", async () => {
  fetchMock.mockResolvedValue(reply(200));
  render(<TwoFactorGate enrolled />);
  await userEvent.click(screen.getByRole("button", { name: /kode cadangan/ }));
  await enter("ABCD-EFGH-IJKL-MNOP", "Kode cadangan");
  await waitFor(() => expect(mocks.reloadPage).toHaveBeenCalled());
  expect(sent()[0][1]).toEqual({ code: "ABCDEFGHIJKLMNOP" });
});

it("renews an expired session once", async () => {
  fetchMock.mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(200));
  mocks.recoverSession.mockResolvedValue("ok");
  render(<TwoFactorGate enrolled />);
  await enter("123456");
  await waitFor(() => expect(mocks.reloadPage).toHaveBeenCalled());
});

it("sets up a phone and insists that recovery codes are saved", async () => {
  fetchMock
    .mockResolvedValueOnce(reply(200, { data: { secret: "ABCDEFGH", uri: "otpauth://totp/x?secret=ABCDEFGH" } }))
    .mockResolvedValueOnce(reply(200, { data: ["AAAABBBBCCCCDDDD"] }));
  render(<TwoFactorGate enrolled={false} />);
  await userEvent.click(screen.getByRole("button", { name: "Mulai pasang" }));
  expect(await screen.findByText("ABCD EFGH")).toBeTruthy();
  expect(document.querySelector("svg")).not.toBeNull();
  await enter("123456", "Kode 6 angka", "Pasang");

  expect(await screen.findByText("AAAA-BBBB-CCCC-DDDD")).toBeTruthy();
  const finish = screen.getByRole("button", { name: "Selesai" });
  expect(finish).toHaveProperty("disabled", true);
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(finish);
  expect(mocks.goTo).toHaveBeenCalledWith("/");
});

it("shows why setup cannot start", async () => {
  fetchMock.mockResolvedValue(reply(409, { message: "Belum bisa" }));
  render(<TwoFactorGate enrolled={false} />);
  await userEvent.click(screen.getByRole("button", { name: "Mulai pasang" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Belum bisa");
});
