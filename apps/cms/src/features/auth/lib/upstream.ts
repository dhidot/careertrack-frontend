// Server-side only: calls the API Gateway and owns the admin cookies.
// Never import this module from client components.

import { isIP } from "node:net";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { isAdmin, meResponseSchema, type SessionResult } from "./types";

const PRODUCTION = process.env.NODE_ENV === "production";

// Different names from apps/web, so the two sessions never mix. __Host-
// makes the browser refuse the cookie unless it is Secure and host-only.
const PREFIX = PRODUCTION ? "__Host-" : "";
export const ACCESS_COOKIE = `${PREFIX}careertrack_admin_access`;
export const REFRESH_COOKIE = `${PREFIX}careertrack_admin_refresh`;

const NO_STORE = { "Cache-Control": "no-store" };
const TIMEOUT_MS = 12_000;
const MAX_TOKEN_LENGTH = 8192;
const JWT_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

const token = z.string().min(1).max(MAX_TOKEN_LENGTH);
const tokensSchema = z.object({
  data: z.object({ accessToken: token.regex(JWT_PATTERN), refreshToken: token }),
});

export type Tokens = z.infer<typeof tokensSchema>["data"];
type Headers = Record<string, string>;

export function json(status: number, message: string, data?: unknown) {
  return NextResponse.json(
    { code: String(status), message, ...(data === undefined ? {} : { data }) },
    { status, headers: NO_STORE }
  );
}

/** A missing Origin is rejected too. */
export function isSameOrigin(request: NextRequest): boolean {
  return request.headers.get("origin") === new URL(request.url).origin;
}

export function readTokens(request: NextRequest) {
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  return {
    accessToken: access && JWT_PATTERN.test(access) ? access : null,
    refreshToken:
      refresh && refresh.trim() && refresh.length <= MAX_TOKEN_LENGTH
        ? refresh
        : null,
  };
}

// No maxAge: the admin session ends when the browser closes.
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: PRODUCTION,
  sameSite: "strict" as const,
  path: "/",
};

export function setSessionCookies(response: NextResponse, tokens: Tokens) {
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, COOKIE_OPTIONS);
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, COOKIE_OPTIONS);
}

export function clearSessionCookies(response: NextResponse) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) {
    response.cookies.set(name, "", { ...COOKIE_OPTIONS, maxAge: 0 });
  }
}

/** The visitor's IP, so the gateway limits each visitor separately. */
export function clientHeaders(request: NextRequest): Headers {
  const key = process.env.GATEWAY_BFF_KEY?.trim();
  const ip = [
    request.headers.get("x-real-ip"),
    request.headers.get("x-forwarded-for")?.split(",")[0],
  ]
    .map((value) => value?.trim() ?? "")
    .find((value) => isIP(value));
  return key && ip
    ? { "X-CareerTrack-Client-IP": ip, "X-CareerTrack-BFF-Key": key }
    : {};
}

function endpoint(path: string): URL {
  const base = new URL(process.env.API_GATEWAY_URL ?? "");
  if (
    !["http:", "https:"].includes(base.protocol) ||
    base.username || base.password || base.search || base.hash
  ) {
    throw new Error("Invalid API_GATEWAY_URL");
  }
  return new URL(path, base);
}

export async function call(
  method: "GET" | "POST",
  path: string,
  options: { accessToken?: string; body?: unknown; headers?: Headers } = {}
): Promise<Response> {
  return fetch(endpoint(path), {
    method,
    headers: {
      ...options.headers,
      Accept: "application/json",
      ...(options.accessToken
        ? { Authorization: `Bearer ${options.accessToken}` }
        : {}),
      ...(options.body === undefined
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

type TokenResult =
  | { status: "ok"; tokens: Tokens }
  | { status: "rejected" | "rate-limited" | "unavailable" };

async function requestTokens(
  path: string,
  body: unknown,
  headers: Headers
): Promise<TokenResult> {
  try {
    const response = await call("POST", path, { body, headers });
    if (response.status === 400 || response.status === 401) {
      return { status: "rejected" };
    }
    if (response.status === 429) return { status: "rate-limited" };
    if (response.status !== 200) return { status: "unavailable" };
    const parsed = tokensSchema.safeParse(await response.json());
    return parsed.success
      ? { status: "ok", tokens: parsed.data.data }
      : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}

export function login(email: string, password: string, headers: Headers) {
  return requestTokens("/api/auth/login", { email, password }, headers);
}

export function refresh(refreshToken: string, headers: Headers) {
  return requestTokens("/api/auth/refresh", { refreshToken }, headers);
}

/** Auth reads the role from its database on every call. */
export async function fetchSession(
  accessToken: string | null | undefined
): Promise<SessionResult> {
  if (!accessToken || !JWT_PATTERN.test(accessToken)) {
    return { status: "unauthenticated" };
  }
  try {
    const response = await call("GET", "/api/auth/me", { accessToken });
    if (response.status === 401) return { status: "unauthenticated" };
    if (response.status === 403) return { status: "forbidden" };
    if (response.status !== 200) return { status: "unavailable" };
    const parsed = meResponseSchema.safeParse(await response.json());
    if (!parsed.success) return { status: "unavailable" };
    const user = parsed.data.data;
    return isAdmin(user)
      ? { status: "authenticated", user }
      : { status: "forbidden" };
  } catch {
    return { status: "unavailable" };
  }
}

/** Best effort: the caller clears or withholds cookies either way. */
export async function revoke(tokens: Tokens, headers: Headers) {
  try {
    const response = await call("POST", "/api/auth/logout", {
      accessToken: tokens.accessToken,
      body: { refreshToken: tokens.refreshToken },
      headers,
    });
    return response.status === 200 ? "ok" : response.status === 401 ? "expired" : "failed";
  } catch {
    return "failed";
  }
}
