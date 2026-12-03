import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn();
vi.mock("@/features/auth/lib/session-client", () => ({ getSession: () => getSession() }));

import { changeStatus, createApplication, getApplication, removeStep, updateNote, updateStep } from "./career-client";

const fetchMock = vi.fn<typeof fetch>();
const ID = "3f6f1d5e-8a39-4c35-9a59-0d3c4a1f2b7c";

const detail = {
  id: ID,
  companyName: "Bank B",
  positionTitle: "Backend Engineer",
  jobUrl: null,
  location: null,
  workMode: null,
  status: "APPLIED",
  appliedAt: null,
  archived: false,
  archivedAt: null,
  version: 1,
  createdAt: "2026-11-30T01:00:00Z",
  updatedAt: "2026-11-30T01:00:00Z",
};

function respond(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("career client", () => {
  it("refreshes the session once on 401 and retries", async () => {
    fetchMock
      .mockResolvedValueOnce(respond(401, { code: "401", message: "Unauthorized" }))
      .mockResolvedValueOnce(respond(200, { code: "200", message: "OK", data: detail }));
    getSession.mockResolvedValueOnce({ status: "authenticated", user: {} });

    const result = await getApplication(ID);

    expect(result).toEqual({ ok: true, data: detail });
    expect(getSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports unauthenticated when the refresh fails, without retrying", async () => {
    fetchMock.mockResolvedValueOnce(respond(401, { code: "401" }));
    getSession.mockResolvedValueOnce({ status: "unauthenticated" });

    const result = await getApplication(ID);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.kind).toBe("unauthenticated");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not loop when the retry is still 401", async () => {
    fetchMock.mockResolvedValue(respond(401, { code: "401" }));
    getSession.mockResolvedValue({ status: "authenticated", user: {} });

    const result = await getApplication(ID);

    expect(!result.ok && result.kind).toBe("unauthenticated");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("surfaces 409 as a conflict with the server message", async () => {
    fetchMock.mockResolvedValueOnce(
      respond(409, { code: "409", message: "This application was changed elsewhere. Reload and try again." })
    );

    const result = await changeStatus(ID, 0, "OFFER");

    expect(result).toEqual({
      ok: false,
      kind: "conflict",
      message: "This application was changed elsewhere. Reload and try again.",
    });
    const [, init] = fetchMock.mock.calls[0];
    expect(init?.body).toBe(JSON.stringify({ version: 0, status: "OFFER" }));
  });

  it("returns field errors from a 400", async () => {
    fetchMock.mockResolvedValueOnce(
      respond(400, { code: "400", message: "Invalid request", data: { jobUrl: "must be an http(s) URL" } })
    );

    const result = await createApplication({
      companyName: "A",
      positionTitle: "B",
      jobUrl: "ftp://x",
      location: null,
      workMode: null,
      appliedAt: null,
      status: "WISHLIST",
    });

    expect(!result.ok && result.kind).toBe("invalid");
    expect(!result.ok && result.fieldErrors).toEqual({ jobUrl: "must be an http(s) URL" });
  });

  it("treats a malformed success response as unavailable", async () => {
    fetchMock.mockResolvedValueOnce(respond(200, { code: "200", data: { id: "nope" } }));

    const result = await getApplication(ID);

    expect(!result.ok && result.kind).toBe("unavailable");
  });

  it("reports network failures as unavailable", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const result = await getApplication(ID);

    expect(!result.ok && result.kind).toBe("unavailable");
  });

  it("deletes a step with the version in the query and no body", async () => {
    fetchMock.mockResolvedValueOnce(respond(200, { code: "200", message: "Deleted", data: null }));

    const result = await removeStep(ID, "9b2d4c1e-7f3a-4e5b-8c6d-1a2b3c4d5e6f", 4);

    expect(result).toEqual({ ok: true, data: null });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`/api/v1/career/applications/${ID}/steps/9b2d4c1e-7f3a-4e5b-8c6d-1a2b3c4d5e6f?version=4`);
    expect(init?.method).toBe("DELETE");
    expect(init?.body).toBeUndefined();
  });

  it("distinguishes a missing step from a missing application", async () => {
    fetchMock.mockResolvedValueOnce(respond(404, { code: "404", message: "Step not found" }));

    const result = await updateStep(ID, ID, 0, { name: "A", state: "PASSED", scheduledAt: null, location: null, note: null });

    expect(!result.ok && result.kind).toBe("step-not-found");
  });

  it("recognises a missing note", async () => {
    fetchMock.mockResolvedValueOnce(respond(404, { code: "404", message: "Note not found" }));

    const result = await updateNote(ID, ID, 0, "Text");

    expect(!result.ok && result.kind).toBe("note-not-found");
  });
});
