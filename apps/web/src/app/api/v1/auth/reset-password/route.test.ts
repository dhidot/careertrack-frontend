import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";
import { INVALID_RESET_LINK } from "@/features/auth/schemas/password-reset-schema";
import { POST } from "./route";

const fetchMock = vi.fn<typeof fetch>();
const URL_BASE = "http://localhost:3000/api/v1/auth/reset-password";
const TOKEN = "A".repeat(43);
const PASSWORD = "Brightmoon2026";

function makeRequest(body: unknown, origin: string | null = "http://localhost:3000"): NextRequest {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (origin !== null) headers.Origin = origin;
  return new NextRequest(URL_BASE, { method: "POST", headers, body: JSON.stringify(body) });
}

function json(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/v1/auth/reset-password", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("API_GATEWAY_URL", "http://127.0.0.1:8080");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("forwards token and new password in the body only", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { code: "200" }));

    const response = await POST(makeRequest({ token: TOKEN, newPassword: PASSWORD }));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("http://127.0.0.1:8080/api/auth/reset-password");
    expect(String(url)).not.toContain(TOKEN);
    expect(init?.body).toBe(JSON.stringify({ token: TOKEN, newPassword: PASSWORD }));
    // The answer never repeats the token or the password.
    const text = JSON.stringify(await response.json());
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain(PASSWORD);
  });

  it("refuses other origins", async () => {
    const response = await POST(makeRequest({ token: TOKEN, newPassword: PASSWORD }, "https://evil.example"));
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers a malformed token with the invalid-link message", async () => {
    const response = await POST(makeRequest({ token: "short", newPassword: PASSWORD }));
    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(INVALID_RESET_LINK);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers a weak password with the rule it breaks", async () => {
    const response = await POST(makeRequest({ token: TOKEN, newPassword: "alllowercase1" }));
    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(
      "Password must contain uppercase, lowercase, and a number"
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes on Auth's 400 message, such as a common password", async () => {
    const message = "This password is too common. Please choose a different one.";
    fetchMock.mockResolvedValueOnce(json(400, { code: "400", message }));

    const response = await POST(makeRequest({ token: TOKEN, newPassword: PASSWORD }));
    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(message);
  });

  it("uses a general message when Auth's 400 has none or a very long one", async () => {
    fetchMock.mockResolvedValueOnce(json(400, { message: "x".repeat(500) }));
    const response = await POST(makeRequest({ token: TOKEN, newPassword: PASSWORD }));
    expect((await response.json()).message).toBe("Please check your new password and try again.");
  });

  it("passes on 429, hides 500, and reports timeouts", async () => {
    fetchMock.mockResolvedValueOnce(json(429));
    expect((await POST(makeRequest({ token: TOKEN, newPassword: PASSWORD }))).status).toBe(429);

    fetchMock.mockResolvedValueOnce(json(500));
    expect((await POST(makeRequest({ token: TOKEN, newPassword: PASSWORD }))).status).toBe(502);

    fetchMock.mockRejectedValueOnce(Object.assign(new Error("slow"), { name: "TimeoutError" }));
    expect((await POST(makeRequest({ token: TOKEN, newPassword: PASSWORD }))).status).toBe(504);
  });
});
