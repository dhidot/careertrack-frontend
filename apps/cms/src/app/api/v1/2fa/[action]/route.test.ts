import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ACCESS_COOKIE } from "@/features/auth/lib/upstream";

import { POST } from "./route";

const ORIGIN = "http://localhost:3001";
const SETUP = { secret: "ABC", uri: "otpauth://totp/x?secret=ABC" };
const fetchMock = vi.fn<typeof fetch>();

function act(action: string, options: { body?: unknown; origin?: string; cookie?: boolean } = {}) {
  const headers = new Headers({ origin: options.origin ?? ORIGIN });
  if (options.cookie !== false) headers.set("cookie", `${ACCESS_COOKIE}=a.b.c`);
  return POST(
    new NextRequest(`${ORIGIN}/api/v1/2fa/${action}`, {
      method: "POST",
      headers,
      body: JSON.stringify(options.body ?? { code: "123456" }),
    }),
    { params: Promise.resolve({ action }) }
  );
}
const upstream = (status: number, data?: unknown) =>
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ data }), { status }));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_GATEWAY_URL", "http://gateway.test");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

it("forwards a code", async () => {
  upstream(200);
  expect((await act("verify")).status).toBe(200);
  const [url, options] = fetchMock.mock.calls[0];
  expect(String(url)).toBe("http://gateway.test/api/admin/2fa/verify");
  expect(options?.body).toBe('{"code":"123456"}');
});

it("returns setup data and recovery codes without caching", async () => {
  upstream(200, SETUP);
  const setup = await act("setup", { body: {} });
  expect((await setup.json()).data).toEqual(SETUP);
  expect(setup.headers.get("Cache-Control")).toBe("no-store");
  upstream(200, ["A", "B"]);
  expect((await (await act("confirm")).json()).data).toEqual(["A", "B"]);
});

it("never calls the gateway for bad requests", async () => {
  expect((await act("verify", { origin: "https://evil.example" })).status).toBe(403);
  expect((await act("disable")).status).toBe(404);
  expect((await act("toString")).status).toBe(404);
  expect((await act("verify", { cookie: false })).status).toBe(401);
  for (const body of [{}, { code: "" }, { code: "1".repeat(41) }, { code: "1", x: 1 }]) {
    expect((await act("verify", { body })).status).toBe(400);
  }
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each([
  [400, 400],
  [401, 401],
  [403, 403],
  [409, 409],
  [429, 429],
  [500, 503],
])("maps upstream %i to %i", async (from, to) => {
  upstream(from);
  expect((await act("verify")).status).toBe(to);
});

it("rejects malformed setup data", async () => {
  upstream(200, { secret: "ABC", uri: "javascript:x" });
  expect((await act("setup", { body: {} })).status).toBe(503);
});
