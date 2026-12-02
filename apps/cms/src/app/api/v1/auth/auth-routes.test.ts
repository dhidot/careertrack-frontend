import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
} from "@/features/auth/lib/upstream";

import { POST as login } from "./login/route";
import { POST as logout } from "./logout/route";
import { GET as me } from "./me/route";
import { POST as refresh } from "./refresh/route";

const ORIGIN = "http://localhost:3001";
const TOKENS = { accessToken: "a.b.c", refreshToken: "refresh" };
const CREDENTIALS = { email: "boss@example.com", password: "secret" };

type Reply = { status: number; body?: unknown } | Error;
let replies: Record<string, Reply[]>;
const fetchMock = vi.fn<typeof fetch>();

function user(role: string) {
  return {
    status: 200,
    body: {
      code: "200",
      data: {
        id: "123e4567-e89b-42d3-a456-426614174000",
        username: "boss",
        email: "boss@example.com",
        roles: [role],
        permissions: [],
      },
    },
  };
}
const tokens = (value = TOKENS) => ({ status: 200, body: { code: "200", data: value } });

function request(path: string, options: { body?: unknown; origin?: string | null; cookies?: boolean } = {}) {
  const headers = new Headers({ "x-real-ip": "203.0.113.9" });
  if (options.origin !== null) headers.set("origin", options.origin ?? ORIGIN);
  if (options.cookies) {
    headers.set("cookie", `${ACCESS_COOKIE}=a.b.c; ${REFRESH_COOKIE}=refresh`);
  }
  return new NextRequest(`${ORIGIN}/api/v1/auth/${path}`, {
    method: path === "me" ? "GET" : "POST",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

const called = () => fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname);

beforeEach(() => {
  replies = {};
  fetchMock.mockImplementation(async (url) => {
    const reply = replies[new URL(String(url)).pathname]?.shift();
    if (!reply) throw new Error("unexpected call");
    if (reply instanceof Error) throw reply;
    return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status });
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_GATEWAY_URL", "http://gateway.test");
  vi.stubEnv("GATEWAY_BFF_KEY", "key");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

describe("login", () => {
  it("signs an administrator in without exposing tokens", async () => {
    replies = { "/api/auth/login": [tokens()], "/api/auth/me": [user("ADMIN")] };
    const response = await login(request("login", { body: CREDENTIALS }));

    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain("a.b.c");
    const cookie = response.cookies.get(ACCESS_COOKIE);
    expect(cookie).toMatchObject({ value: "a.b.c", httpOnly: true, sameSite: "strict", path: "/" });
    expect(cookie?.maxAge).toBeUndefined();
    expect(response.cookies.get(REFRESH_COOKIE)?.value).toBe("refresh");
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({
      "X-CareerTrack-Client-IP": "203.0.113.9",
    });
  });

  it("answers a normal user exactly like a wrong password and ends that session", async () => {
    replies = { "/api/auth/login": [{ status: 401 }] };
    const wrong = await login(request("login", { body: CREDENTIALS }));
    replies = {
      "/api/auth/login": [tokens()],
      "/api/auth/me": [user("USER")],
      "/api/auth/logout": [{ status: 200 }],
    };
    const normalUser = await login(request("login", { body: CREDENTIALS }));

    expect(normalUser.status).toBe(wrong.status);
    expect(await normalUser.json()).toEqual(await wrong.json());
    expect(normalUser.headers.get("set-cookie")).toBeNull();
    expect(called()).toContain("/api/auth/logout");
  });

  it("creates no session when the role cannot be checked", async () => {
    replies = {
      "/api/auth/login": [tokens()],
      "/api/auth/me": [new Error("down")],
      "/api/auth/logout": [new Error("down")],
    };
    const response = await login(request("login", { body: CREDENTIALS }));
    expect(response.status).toBe(503);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each([
    [429, 429],
    [400, 401],
    [500, 503],
  ])("maps upstream %i to %i", async (upstream, expected) => {
    replies = { "/api/auth/login": [{ status: upstream }] };
    expect((await login(request("login", { body: CREDENTIALS }))).status).toBe(expected);
  });

  it("rejects foreign origins, bad input and missing configuration", async () => {
    for (const origin of [null, "https://evil.example"]) {
      expect((await login(request("login", { body: CREDENTIALS, origin }))).status).toBe(403);
    }
    for (const body of [undefined, {}, { ...CREDENTIALS, role: "ADMIN" }]) {
      expect((await login(request("login", { body }))).status).toBe(400);
    }
    vi.stubEnv("API_GATEWAY_URL", "");
    expect((await login(request("login", { body: CREDENTIALS }))).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("me", () => {
  it.each([
    [user("ADMIN"), 200],
    [user("USER"), 403],
    [{ status: 401 }, 401],
    [{ status: 500 }, 503],
    [{ status: 200, body: {} }, 503],
  ])("case %#", async (reply, expected) => {
    replies = { "/api/auth/me": [reply] };
    expect((await me(request("me", { cookies: true }))).status).toBe(expected);
  });

  it("needs a cookie", async () => {
    expect((await me(request("me"))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("refresh", () => {
  it("stores the new pair", async () => {
    replies = { "/api/auth/refresh": [tokens({ accessToken: "d.e.f", refreshToken: "next" })] };
    const response = await refresh(request("refresh", { cookies: true }));
    expect(response.cookies.get(ACCESS_COOKIE)?.value).toBe("d.e.f");
    expect(response.cookies.get(REFRESH_COOKIE)?.value).toBe("next");
  });

  it("rejects an expired session, no cookie and foreign origins", async () => {
    replies = { "/api/auth/refresh": [{ status: 401 }] };
    expect((await refresh(request("refresh", { cookies: true }))).status).toBe(401);
    expect((await refresh(request("refresh"))).status).toBe(401);
    expect((await refresh(request("refresh", { cookies: true, origin: null }))).status).toBe(403);
  });
});

describe("logout", () => {
  it("revokes the session and clears cookies", async () => {
    replies = { "/api/auth/logout": [{ status: 200 }] };
    const response = await logout(request("logout", { cookies: true }));
    expect((await response.json()).data.sessionRevoked).toBe(true);
    expect(response.cookies.get(ACCESS_COOKIE)).toMatchObject({ value: "", maxAge: 0 });
    expect(response.cookies.get(REFRESH_COOKIE)).toMatchObject({ value: "", maxAge: 0 });
  });

  it("renews an expired access token once so it can revoke", async () => {
    replies = {
      "/api/auth/logout": [{ status: 401 }, { status: 200 }],
      "/api/auth/refresh": [tokens()],
    };
    const response = await logout(request("logout", { cookies: true }));
    expect((await response.json()).data.sessionRevoked).toBe(true);
  });

  it("still signs this browser out when Auth is down", async () => {
    replies = { "/api/auth/logout": [new Error("down")] };
    const response = await logout(request("logout", { cookies: true }));
    expect(response.status).toBe(200);
    expect((await response.json()).data.sessionRevoked).toBe(false);
    expect(response.cookies.get(REFRESH_COOKIE)?.maxAge).toBe(0);
  });

  it("rejects foreign origins", async () => {
    expect((await logout(request("logout", { cookies: true, origin: null }))).status).toBe(403);
  });
});
