import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";

import { MAX_CV_BYTES } from "@/features/cv/lib/cv-rules";

import { GET, PUT } from "./route";

const fetchMock = vi.fn<typeof fetch>();
const ORIGIN = "http://localhost:3000";
const ACCESS = "header.payload.signature";

function request(method: string, headers: Record<string, string> = {}, body?: BodyInit) {
  return new NextRequest(`${ORIGIN}/api/v1/career/cv/file`, {
    method,
    headers: { Cookie: `careertrack_access=${ACCESS}`, ...headers },
    body,
  });
}

const put = (headers: Record<string, string> = {}, body: BodyInit = "%PDF-1.7") =>
  request("PUT", { Origin: ORIGIN, "Content-Type": "application/pdf", ...headers }, body);
const get = (headers: Record<string, string> = {}) => request("GET", { "sec-fetch-site": "same-origin", ...headers });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_GATEWAY_URL", "http://gateway.test");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("CV file route", () => {
  it("forwards a PDF with the token and an encoded name", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { code: "200", message: "Success", data: {} }));
    const response = await PUT(put({ "X-File-Name": "CV%20A.pdf" }));

    expect(response.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://gateway.test/api/career/cv/file");
    expect(init?.headers).toMatchObject({ Authorization: `Bearer ${ACCESS}`, "X-File-Name": "CV%20A.pdf" });
  });

  it("refuses other origins, other types, big files and missing sessions before calling upstream", async () => {
    expect((await PUT(put({ Origin: "https://evil.example" }))).status).toBe(403);
    expect((await PUT(put({ "Content-Type": "text/html" }))).status).toBe(415);
    expect((await PUT(put({}, new Uint8Array(MAX_CV_BYTES + 1)))).status).toBe(413);
    expect((await PUT(put({ Cookie: "x=1" }))).status).toBe(401);
    expect((await GET(get({ "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect((await GET(request("GET"))).status).toBe(403);
    expect((await GET(get({ Cookie: "x=1" }))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("downloads as an attachment that is never cached", async () => {
    fetchMock.mockResolvedValueOnce(new Response("%PDF-1.7", { headers: { "Content-Type": "application/pdf" } }));
    const response = await GET(get());

    expect(await response.text()).toBe("%PDF-1.7");
    expect(response.headers.get("Content-Disposition")).toBe("attachment");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("passes limit messages on but hides unexpected answers", async () => {
    fetchMock.mockResolvedValueOnce(json(429, { code: "429", message: "You can upload a CV at most 5 times a day." }));
    const limited = await PUT(put());
    expect(limited.status).toBe(429);
    expect((await limited.json()).message).toMatch(/5 times/);

    fetchMock.mockResolvedValueOnce(json(500, { code: "500", message: "internal detail" }));
    expect((await (await PUT(put())).json()).message).not.toMatch(/internal/);

    fetchMock.mockResolvedValueOnce(new Response("<html>", { headers: { "Content-Type": "text/html" } }));
    expect((await GET(get())).status).toBe(502);
  });
});
