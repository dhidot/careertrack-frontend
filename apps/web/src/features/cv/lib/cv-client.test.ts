import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.hoisted(() => vi.fn());
vi.mock("@/features/auth/lib/session-client", () => ({ getSession }));

import { deleteCv, getCv, uploadCv } from "./cv-client";
import { MAX_CV_BYTES, checkCv, formatSize } from "./cv-rules";

const fetchMock = vi.fn<typeof fetch>();
const CV = { id: "3f6f1d5e-8a39-4c35-9a59-0d3c4a1f2b7c", fileName: "CV.pdf", sizeBytes: 10, uploadedAt: "2026-12-04T01:00:00Z" };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("cv client", () => {
  it("reads no CV as null", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { code: "200", data: null }));
    expect(await getCv()).toEqual({ ok: true, data: null });
  });

  it("sends the file with an encoded name and retries once after a refresh", async () => {
    getSession.mockResolvedValue({ status: "authenticated" });
    fetchMock.mockResolvedValueOnce(json(401, {})).mockResolvedValueOnce(json(200, { data: CV }));
    const result = await uploadCv(new File(["%PDF-"], "CV saya é.pdf"));

    expect(result).toEqual({ ok: true, data: CV });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1]?.headers).toMatchObject({ "X-File-Name": "CV%20saya%20%C3%A9.pdf" });
  });

  it("reports an ended session, a changed CV and the server's message", async () => {
    getSession.mockResolvedValue({ status: "unauthenticated" });
    fetchMock.mockResolvedValueOnce(json(401, {}));
    expect(await getCv()).toMatchObject({ kind: "unauthenticated" });
    fetchMock.mockResolvedValueOnce(json(409, { message: "Changed" }));
    expect(await deleteCv(CV.id)).toMatchObject({ kind: "stale", message: "Changed" });
    fetchMock.mockRejectedValueOnce(new Error("x"));
    expect(await getCv()).toMatchObject({ kind: "failed" });
  });

  it("checks files before sending", async () => {
    expect(await checkCv(new File(["%PDF-1.7"], "a.pdf"))).toBeNull();
    expect(await checkCv(new File([], "a.pdf"))).toMatch(/empty/);
    expect(await checkCv(new File(["hello"], "a.pdf"))).toMatch(/PDF/);
    expect(await checkCv(new File([new Uint8Array(MAX_CV_BYTES + 1)], "a.pdf"))).toMatch(/2 MB/);
    expect(formatSize(1536 * 1024)).toBe("1.5 MB");
  });
});
