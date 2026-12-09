import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";
import { GET } from "./route";

const fetchMock = vi.fn<typeof fetch>();
const ACCESS = "header.payload.signature";

function makeRequest(access: string | null = ACCESS): NextRequest {
  const headers: Record<string, string> = {};
  if (access) headers.Cookie = `careertrack_access=${access}`;
  return new NextRequest("http://localhost:3000/api/v1/account/export", { method: "GET", headers });
}

function json(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Answers by path, so the order of the two calls does not matter. */
function answer(account: Response, career: Response) {
  fetchMock.mockImplementation(async (url) =>
    String(url).includes("/api/auth/") ? account : career
  );
}

describe("GET /api/v1/account/export", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("API_GATEWAY_URL", "http://127.0.0.1:8080");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("joins the account and the career data into one document", async () => {
    answer(
      json(200, { code: "200", data: { username: "jane" } }),
      json(200, { code: "200", data: { applications: [{ company_name: "Bank A" }] } })
    );

    const response = await GET(makeRequest());

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.json();
    expect(body.data.account.username).toBe("jane");
    expect(body.data.career.applications[0].company_name).toBe("Bank A");
    expect(typeof body.data.exportedAt).toBe("string");

    const urls = fetchMock.mock.calls.map(([url]) => String(url)).sort();
    expect(urls).toEqual([
      "http://127.0.0.1:8080/api/auth/account/export",
      "http://127.0.0.1:8080/api/career/account/export",
    ]);
    for (const [, init] of fetchMock.mock.calls) {
      expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${ACCESS}`);
    }
  });

  it("answers 401 without a session or when a token is refused", async () => {
    expect((await GET(makeRequest(null))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();

    answer(json(401), json(200, { data: {} }));
    expect((await GET(makeRequest())).status).toBe(401);
  });

  it("never sends half a file", async () => {
    answer(json(200, { data: { username: "jane" } }), json(500, { message: "boom" }));

    const response = await GET(makeRequest());
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain("jane");
  });

  it("reports a gateway that cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect((await GET(makeRequest())).status).toBe(503);
  });
});
