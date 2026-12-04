import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";

import { DELETE, GET, PATCH, POST, PUT } from "./route";

const fetchMock = vi.fn<typeof fetch>();

const ACCESS = "header.payload.signature";
const ID = "3f6f1d5e-8a39-4c35-9a59-0d3c4a1f2b7c";
const ORIGIN = "http://localhost:3000";

function request(
  path: string,
  init: { method?: string; body?: string; origin?: string | null; cookie?: string | null } = {}
): NextRequest {
  const headers: Record<string, string> = {};
  const origin = init.origin === undefined ? ORIGIN : init.origin;
  if (origin) headers.Origin = origin;
  const cookie = init.cookie === undefined ? `careertrack_access=${ACCESS}` : init.cookie;
  if (cookie) headers.Cookie = cookie;
  if (init.body !== undefined) headers["Content-Type"] = "application/json";

  return new NextRequest(`${ORIGIN}/api/v1/career/${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body,
  });
}

function ctx(path: string) {
  return { params: Promise.resolve({ path: path.split("?")[0].split("/") }) };
}

function upstream(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_GATEWAY_URL", "http://gateway.test");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("career BFF proxy", () => {
  it("forwards the cookie as a Bearer token and only allowlisted query params", async () => {
    fetchMock.mockResolvedValueOnce(
      upstream(200, { code: "200", message: "OK", data: { items: [] } })
    );

    const path = "applications?status=OFFER&q=bank&evil=1&page=0";
    const response = await GET(request(path), ctx(path));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");

    const [url, init] = fetchMock.mock.calls[0];
    const target = new URL(String(url));
    expect(target.origin + target.pathname).toBe("http://gateway.test/api/career/applications");
    expect(target.searchParams.get("status")).toBe("OFFER");
    expect(target.searchParams.get("q")).toBe("bank");
    expect(target.searchParams.has("evil")).toBe(false);
    expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${ACCESS}`);
  });

  it("rejects paths and methods outside the allowlist without calling upstream", async () => {
    const unknown = await GET(request("admin/users"), ctx("admin/users"));
    expect(unknown.status).toBe(404);

    const traversal = await GET(request(`applications/${ID}/../../x`), ctx(`applications/${ID}/../../x`));
    expect(traversal.status).toBe(404);

    const notUuid = await GET(request("applications/abc"), ctx("applications/abc"));
    expect(notUuid.status).toBe(404);

    const wrongMethod = await PATCH(
      request("applications", { method: "PATCH", body: "{}" }),
      ctx("applications")
    );
    expect(wrongMethod.status).toBe(405);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires a session cookie", async () => {
    const response = await GET(request("applications", { cookie: null }), ctx("applications"));
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects cross-origin and origin-less changes", async () => {
    const cross = await POST(
      request("applications", { method: "POST", body: "{}", origin: "https://evil.example" }),
      ctx("applications")
    );
    const missing = await POST(
      request("applications", { method: "POST", body: "{}", origin: null }),
      ctx("applications")
    );

    expect(cross.status).toBe(403);
    expect(missing.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects malformed and oversized bodies", async () => {
    const malformed = await POST(
      request("applications", { method: "POST", body: "{not json" }),
      ctx("applications")
    );
    const huge = await POST(
      request("applications", {
        method: "POST",
        body: JSON.stringify({ companyName: "x".repeat(20_000) }),
      }),
      ctx("applications")
    );

    expect(malformed.status).toBe(400);
    expect(huge.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes the body through and returns validation and conflict envelopes as-is", async () => {
    fetchMock.mockResolvedValueOnce(
      upstream(409, { code: "409", message: "This application was changed elsewhere. Reload and try again." })
    );

    const body = JSON.stringify({ version: 0, status: "OFFER" });
    const path = `applications/${ID}/status`;
    const response = await PATCH(request(path, { method: "PATCH", body }), ctx(path));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      code: "409",
      message: "This application was changed elsewhere. Reload and try again.",
    });
    const [, init] = fetchMock.mock.calls[0];
    expect(init?.method).toBe("PATCH");
    expect(init?.body).toBe(body);
  });

  it("maps upstream failures without leaking details", async () => {
    fetchMock.mockResolvedValueOnce(upstream(500, { code: "500", message: "NullPointerException at ..." }));
    const p = `applications/${ID}`;
    const failed = await PUT(request(p, { method: "PUT", body: "{}" }), ctx(p));
    expect(failed.status).toBe(502);
    expect(JSON.stringify(await failed.json())).not.toContain("NullPointer");

    fetchMock.mockResolvedValueOnce(upstream(401, { code: "401" }));
    expect((await GET(request("applications"), ctx("applications"))).status).toBe(401);

    fetchMock.mockRejectedValueOnce(Object.assign(new Error("t"), { name: "TimeoutError" }));
    expect((await GET(request("applications"), ctx("applications"))).status).toBe(504);

    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await GET(request("applications"), ctx("applications"))).status).toBe(503);
  });

  it("forwards step routes, including DELETE with only the version query and no body", async () => {
    const STEP = "9b2d4c1e-7f3a-4e5b-8c6d-1a2b3c4d5e6f";
    fetchMock.mockResolvedValueOnce(upstream(200, { code: "200", message: "Deleted", data: null }));

    const path = `applications/${ID}/steps/${STEP}?version=3&evil=1`;
    const response = await DELETE(request(path, { method: "DELETE" }), ctx(path));

    expect(response.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    const target = new URL(String(url));
    expect(target.pathname).toBe(`/api/career/applications/${ID}/steps/${STEP}`);
    expect(target.searchParams.get("version")).toBe("3");
    expect(target.searchParams.has("evil")).toBe(false);
    expect(init?.method).toBe("DELETE");
    expect(init?.body).toBeUndefined();

    fetchMock.mockResolvedValueOnce(upstream(200, { code: "200", message: "OK", data: [] }));
    const order = `applications/${ID}/steps/order`;
    const reordered = await PUT(
      request(order, { method: "PUT", body: JSON.stringify({ stepIds: [STEP] }) }),
      ctx(order)
    );
    expect(reordered.status).toBe(200);
  });

  it("rejects DELETE outside step routes and cross-origin step deletes", async () => {
    const app = `applications/${ID}`;
    expect((await DELETE(request(app, { method: "DELETE" }), ctx(app))).status).toBe(405);

    const step = `applications/${ID}/steps/${ID}`;
    const cross = await DELETE(request(step, { method: "DELETE", origin: "https://evil.example" }), ctx(step));
    expect(cross.status).toBe(403);

    const orderGet = `applications/${ID}/steps/order`;
    expect((await GET(request(orderGet), ctx(orderGet))).status).toBe(405);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards the board route with only perColumn and allows GET only", async () => {
    fetchMock.mockResolvedValueOnce(upstream(200, { code: "200", message: "OK", data: { perColumn: 50, columns: [] } }));

    const path = "applications/board?perColumn=30&status=OFFER";
    const response = await GET(request(path), ctx(path));

    expect(response.status).toBe(200);
    const target = new URL(String(fetchMock.mock.calls[0][0]));
    expect(target.pathname).toBe("/api/career/applications/board");
    expect(target.searchParams.get("perColumn")).toBe("30");
    expect(target.searchParams.has("status")).toBe(false);

    const post = await POST(request("applications/board", { method: "POST", body: "{}" }), ctx("applications/board"));
    expect(post.status).toBe(405);
  });

  it("forwards the dashboard route without query parameters, GET only", async () => {
    fetchMock.mockResolvedValueOnce(upstream(200, { code: "200", message: "OK", data: {} }));

    const response = await GET(request("dashboard?owner=someone-else"), ctx("dashboard"));

    expect(response.status).toBe(200);
    const target = new URL(String(fetchMock.mock.calls[0][0]));
    expect(target.pathname).toBe("/api/career/dashboard");
    expect(target.search).toBe("");

    expect((await POST(request("dashboard", { method: "POST", body: "{}" }), ctx("dashboard"))).status).toBe(405);
  });

  it("allows only the note routes the app uses", async () => {
    fetchMock.mockImplementation(async () => upstream(200, { code: "200", message: "OK", data: null }));
    const list = `applications/${ID}/notes`;
    const one = `${list}/${ID}`;

    expect((await GET(request(list), ctx(list))).status).toBe(200);
    expect((await POST(request(list, { method: "POST", body: "{}" }), ctx(list))).status).toBe(200);
    expect((await PUT(request(one, { method: "PUT", body: "{}" }), ctx(one))).status).toBe(200);
    const removal = `${one}?version=2`;
    expect((await DELETE(request(removal, { method: "DELETE" }), ctx(removal))).status).toBe(200);
    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toBe(
      `http://gateway.test/api/career/applications/${ID}/notes/${ID}?version=2`
    );
    expect((await GET(request(one), ctx(one))).status).toBe(405);
  });

  it("allows only the template routes the app uses", async () => {
    fetchMock.mockImplementation(async () => upstream(200, { code: "200", message: "OK", data: null }));
    const list = "step-templates";
    const one = `${list}/${ID}`;
    const apply = `applications/${ID}/steps/from-template`;

    expect((await GET(request(list), ctx(list))).status).toBe(200);
    expect((await POST(request(list, { method: "POST", body: "{}" }), ctx(list))).status).toBe(200);
    expect((await PUT(request(one, { method: "PUT", body: "{}" }), ctx(one))).status).toBe(200);
    const removal = `${one}?version=1`;
    expect((await DELETE(request(removal, { method: "DELETE" }), ctx(removal))).status).toBe(200);
    expect((await POST(request(apply, { method: "POST", body: "{}" }), ctx(apply))).status).toBe(200);
    expect((await GET(request(one), ctx(one))).status).toBe(405);
    expect((await GET(request(apply), ctx(apply))).status).toBe(405);
  });

  it("forwards only the calendar range, read-only", async () => {
    fetchMock.mockImplementation(async () => upstream(200, { code: "200", message: "OK", data: null }));
    const path = "calendar?from=2026-12-01T00:00:00.000Z&until=2027-01-01T00:00:00.000Z&evil=1";

    expect((await GET(request(path), ctx(path))).status).toBe(200);
    const url = new URL(String(fetchMock.mock.calls.at(-1)?.[0]));
    expect(url.pathname).toBe("/api/career/calendar");
    expect([...url.searchParams.keys()]).toEqual(["from", "until"]);
    expect((await POST(request("calendar", { method: "POST", body: "{}" }), ctx("calendar"))).status).toBe(405);
  });

  it("allows a larger body only for the CV builder draft", async () => {
    fetchMock.mockImplementation(async () => upstream(200, { code: "200", message: "OK", data: null }));
    const draft = JSON.stringify({ revision: 0, content: { text: "x".repeat(60_000) } });

    const saved = await PUT(request("cv/draft", { method: "PUT", body: draft }), ctx("cv/draft"));
    expect(saved.status).toBe(200);
    expect(new URL(String(fetchMock.mock.calls.at(-1)?.[0])).pathname).toBe("/api/career/cv/draft");
    expect(fetchMock.mock.calls.at(-1)?.[1]?.body).toBe(draft);

    expect((await GET(request("cv/draft"), ctx("cv/draft"))).status).toBe(200);

    // Same size elsewhere is still too large, and the draft has its own cap.
    const other = await POST(request("applications", { method: "POST", body: draft }), ctx("applications"));
    expect(other.status).toBe(413);
    const huge = JSON.stringify({ revision: 0, content: { text: "x".repeat(140_000) } });
    expect((await PUT(request("cv/draft", { method: "PUT", body: huge }), ctx("cv/draft"))).status).toBe(413);

    expect((await DELETE(request("cv/draft", { method: "DELETE" }), ctx("cv/draft"))).status).toBe(405);
    const crossSite = await PUT(request("cv/draft", { method: "PUT", body: draft, origin: "https://evil.example" }), ctx("cv/draft"));
    expect(crossSite.status).toBe(403);
  });
});
