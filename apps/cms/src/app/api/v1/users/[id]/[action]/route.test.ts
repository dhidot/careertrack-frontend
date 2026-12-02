import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ACCESS_COOKIE } from "@/features/auth/lib/upstream";

import { POST } from "./route";

const ORIGIN = "http://localhost:3001";
const ID = "123e4567-e89b-42d3-a456-426614174000";
const fetchMock = vi.fn<typeof fetch>();

function act(
  action: string,
  options: { id?: string; body?: unknown; origin?: string; cookie?: boolean } = {}
) {
  const id = options.id ?? ID;
  const headers = new Headers({ origin: options.origin ?? ORIGIN });
  if (options.cookie !== false) headers.set("cookie", `${ACCESS_COOKIE}=a.b.c`);
  return POST(
    new NextRequest(`${ORIGIN}/api/v1/users/x/${action}`, {
      method: "POST",
      headers,
      body: JSON.stringify(options.body ?? { reason: " spam " }),
    }),
    { params: Promise.resolve({ id, action }) }
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_GATEWAY_URL", "http://gateway.test");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

it.each(["suspend", "reactivate", "revoke-sessions"])("forwards %s", async (action) => {
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  expect((await act(action)).status).toBe(200);
  const [url, options] = fetchMock.mock.calls[0];
  expect(String(url)).toBe(`http://gateway.test/api/admin/users/${ID}/${action}`);
  expect(options?.headers).toMatchObject({ Authorization: "Bearer a.b.c" });
  expect(options?.body).toBe('{"reason":"spam"}');
});

it("only revoke-sessions may skip the reason", async () => {
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  expect((await act("suspend", { body: { reason: "  " } })).status).toBe(400);
  expect((await act("suspend", { body: { reason: "x".repeat(501) } })).status).toBe(400);
  expect((await act("suspend", { body: { reason: "x", role: "ADMIN" } })).status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
  expect((await act("revoke-sessions", { body: { reason: "" } })).status).toBe(200);
});

it("never calls the gateway for foreign, unknown or signed-out requests", async () => {
  expect((await act("suspend", { origin: "https://evil.example" })).status).toBe(403);
  expect((await act("delete")).status).toBe(404);
  expect((await act("suspend", { id: "../../auth/me" })).status).toBe(404);
  expect((await act("suspend", { cookie: false })).status).toBe(401);
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each([
  [401, 401],
  [403, 403],
  [404, 404],
  [409, 409],
  [429, 429],
  [500, 503],
])("maps upstream %i to %i", async (upstream, expected) => {
  fetchMock.mockResolvedValue(new Response("{}", { status: upstream }));
  expect((await act("suspend")).status).toBe(expected);
});

it("says the result is uncertain when the connection breaks", async () => {
  fetchMock.mockRejectedValue(new Error("down"));
  const response = await act("suspend");
  expect(response.status).toBe(503);
  expect((await response.json()).message).toContain("Belum pasti");
});
