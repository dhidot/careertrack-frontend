import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";
import { FORGOT_PASSWORD_SENT } from "@/features/auth/schemas/password-reset-schema";
import { POST } from "./route";

const fetchMock = vi.fn<typeof fetch>();
const URL_BASE = "http://localhost:3000/api/v1/auth/forgot-password";

function makeRequest(body: unknown, origin: string | null = "http://localhost:3000"): NextRequest {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (origin !== null) headers.Origin = origin;
  return new NextRequest(URL_BASE, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function json(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/v1/auth/forgot-password", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("API_GATEWAY_URL", "http://127.0.0.1:8080");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("forwards the cleaned email and gives the same neutral answer", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { code: "200", message: "anything" }));

    const response = await POST(makeRequest({ email: "  Jane@Example.COM " }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ code: "200", message: FORGOT_PASSWORD_SENT });
    expect(response.headers.get("Cache-Control")).toBe("no-store");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("http://127.0.0.1:8080/api/auth/forgot-password");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ email: "jane@example.com" }));
  });

  it("refuses other origins and requests without an origin", async () => {
    expect((await POST(makeRequest({ email: "a@b.co" }, "https://evil.example"))).status).toBe(403);
    expect((await POST(makeRequest({ email: "a@b.co" }, null))).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a bad email, broken JSON, and extra fields without calling the gateway", async () => {
    expect((await POST(makeRequest({ email: "not-an-email" }))).status).toBe(400);
    expect((await POST(makeRequest("{oops"))).status).toBe(400);
    expect((await POST(makeRequest({ email: "a@b.co", role: "ADMIN" }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes on 429 and hides other gateway errors", async () => {
    fetchMock.mockResolvedValueOnce(json(429));
    expect((await POST(makeRequest({ email: "a@b.co" }))).status).toBe(429);

    fetchMock.mockResolvedValueOnce(json(500, { message: "stack trace" }));
    const response = await POST(makeRequest({ email: "a@b.co" }));
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain("stack trace");
  });

  it("answers 503 when the gateway is not set or cannot be reached", async () => {
    vi.stubEnv("API_GATEWAY_URL", "");
    expect((await POST(makeRequest({ email: "a@b.co" }))).status).toBe(503);

    vi.stubEnv("API_GATEWAY_URL", "http://127.0.0.1:8080");
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await POST(makeRequest({ email: "a@b.co" }))).status).toBe(503);
  });
});
