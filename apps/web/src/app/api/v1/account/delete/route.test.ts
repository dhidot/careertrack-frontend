import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";
import { POST } from "./route";

const fetchMock = vi.fn<typeof fetch>();
const ACCESS = "header.payload.signature";
const PASSWORD = "Password123!";

function makeRequest(
  body: unknown = { password: PASSWORD },
  { origin = "http://localhost:3000", access = ACCESS }: { origin?: string | null; access?: string | null } = {}
): NextRequest {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (origin) headers.Origin = origin;
  if (access) headers.Cookie = `careertrack_access=${access}; careertrack_refresh=opaque-refresh`;
  return new NextRequest("http://localhost:3000/api/v1/account/delete", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function json(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function setCookies(response: Response): string {
  return response.headers.getSetCookie().join("\n");
}

describe("POST /api/v1/account/delete", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("API_GATEWAY_URL", "http://127.0.0.1:8080");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("deletes through Auth with the user's token and clears the cookies", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { code: "200" }));

    const response = await POST(makeRequest());

    expect(response.status).toBe(200);
    expect(setCookies(response)).toMatch(/careertrack_access=;.*Max-Age=0/);
    expect(setCookies(response)).toMatch(/careertrack_refresh=;.*Max-Age=0/);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("http://127.0.0.1:8080/api/auth/account/delete");
    expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${ACCESS}`);
    expect(init?.body).toBe(JSON.stringify({ password: PASSWORD }));
    // The answer never repeats the password.
    expect(JSON.stringify(await response.json())).not.toContain(PASSWORD);
  });

  it("refuses other origins, missing sessions, and empty passwords", async () => {
    expect((await POST(makeRequest(undefined, { origin: "https://evil.example" }))).status).toBe(403);
    expect((await POST(makeRequest(undefined, { access: null }))).status).toBe(401);
    expect((await POST(makeRequest({ password: "" }))).status).toBe(400);
    expect((await POST(makeRequest({ password: PASSWORD, userId: "someone-else" }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps the cookies and passes on Auth's reason when nothing was deleted", async () => {
    fetchMock.mockResolvedValueOnce(json(400, { message: "Incorrect password." }));
    let response = await POST(makeRequest());
    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe("Incorrect password.");
    expect(setCookies(response)).toBe("");

    const careerFailed =
      "We could not delete your career data, so your account was not deleted. Please try again.";
    fetchMock.mockResolvedValueOnce(json(503, { message: careerFailed }));
    response = await POST(makeRequest());
    expect(response.status).toBe(503);
    expect((await response.json()).message).toBe(careerFailed);
    expect(setCookies(response)).toBe("");
  });

  it("maps 429, 401, and other errors", async () => {
    fetchMock.mockResolvedValueOnce(json(429));
    expect((await POST(makeRequest())).status).toBe(429);

    fetchMock.mockResolvedValueOnce(json(401));
    expect((await POST(makeRequest())).status).toBe(401);

    fetchMock.mockResolvedValueOnce(json(500, { message: "stack trace" }));
    const response = await POST(makeRequest());
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain("stack trace");
  });
});
