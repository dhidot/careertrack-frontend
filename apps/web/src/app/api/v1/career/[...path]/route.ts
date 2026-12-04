// BFF proxy for career-service, reached through the API Gateway.
//
// The browser never sees the access token: this route reads the HttpOnly
// cookie and forwards it as a Bearer token. Only an explicit allowlist of
// paths, methods and query parameters is forwarded.
//
// Token refresh is NOT done here. Refresh tokens rotate, so two parallel
// requests refreshing at once would race. A 401 goes back to the client,
// which refreshes through the single-flight session coordinator and
// retries once (see features/applications/lib/career-client.ts).

import { NextRequest, NextResponse } from "next/server";

import {
  NO_STORE_HEADERS,
  gatewayClientHeaders,
  isSameOrigin,
  isTimeoutError,
  readSessionCookies,
  resolveGatewayEndpoint,
} from "@/features/auth/lib/auth-upstream";

const UPSTREAM_TIMEOUT_MS = 12_000;
const MAX_BODY_BYTES = 16 * 1024;

const UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

const HAS_BODY: Method[] = ["POST", "PUT", "PATCH"];

/** path pattern → allowed methods (+ allowed query params). */
const ROUTES: {
  pattern: RegExp;
  methods: Method[];
  query?: string[];
  /** Larger than the default 16 KB, only where the service needs it. */
  maxBody?: number;
}[] = [
  {
    pattern: /^applications$/,
    methods: ["GET", "POST"],
    query: ["archived", "status", "q", "page", "size"],
  },
  { pattern: /^dashboard$/, methods: ["GET"] },
  { pattern: /^cv$/, methods: ["GET", "DELETE"], query: ["id"] },
  // The CV builder draft: up to 64 KB stored, so 128 KB leaves room for spacing.
  { pattern: /^cv\/draft$/, methods: ["GET", "PUT"], maxBody: 128 * 1024 },
  { pattern: /^calendar$/, methods: ["GET"], query: ["from", "until"] },
  { pattern: /^applications\/board$/, methods: ["GET"], query: ["perColumn"] },
  { pattern: new RegExp(`^applications/${UUID}$`), methods: ["GET", "PUT"] },
  { pattern: new RegExp(`^applications/${UUID}/status$`), methods: ["PATCH"] },
  { pattern: new RegExp(`^applications/${UUID}/archive$`), methods: ["POST"] },
  { pattern: new RegExp(`^applications/${UUID}/timeline$`), methods: ["GET"] },
  { pattern: new RegExp(`^applications/${UUID}/steps$`), methods: ["GET", "POST"] },
  { pattern: new RegExp(`^applications/${UUID}/steps/order$`), methods: ["PUT"] },
  {
    pattern: new RegExp(`^applications/${UUID}/steps/${UUID}$`),
    methods: ["PUT", "DELETE"],
    // DELETE carries the expected version as a query parameter.
    query: ["version"],
  },
  { pattern: new RegExp(`^applications/${UUID}/steps/from-template$`), methods: ["POST"] },
  { pattern: /^step-templates$/, methods: ["GET", "POST"] },
  {
    pattern: new RegExp(`^step-templates/${UUID}$`),
    methods: ["PUT", "DELETE"],
    query: ["version"],
  },
  { pattern: new RegExp(`^applications/${UUID}/notes$`), methods: ["GET", "POST"] },
  {
    pattern: new RegExp(`^applications/${UUID}/notes/${UUID}$`),
    methods: ["PUT", "DELETE"],
    query: ["version"],
  },
];

type RouteContext = { params: Promise<{ path: string[] }> };

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { code: String(status), message },
    { status, headers: NO_STORE_HEADERS }
  );
}

async function readJsonBody(
  request: NextRequest,
  maxBytes: number
): Promise<{ ok: true; body: string } | { ok: false; status: number; message: string }> {
  const text = await request.text();

  if (new TextEncoder().encode(text).length > maxBytes) {
    return { ok: false, status: 413, message: "Request body too large" };
  }

  try {
    JSON.parse(text);
  } catch {
    return { ok: false, status: 400, message: "Malformed request body" };
  }

  return { ok: true, body: text };
}

async function proxy(
  request: NextRequest,
  context: RouteContext,
  method: Method
): Promise<NextResponse> {
  const { path } = await context.params;
  const joined = path.join("/");
  const route = ROUTES.find((r) => r.pattern.test(joined));

  if (!route) {
    return errorResponse("Not found", 404);
  }

  if (!route.methods.includes(method)) {
    return errorResponse("Method not allowed", 405);
  }

  // State-changing calls only from our own pages (CSRF defence on top of
  // SameSite=Lax cookies).
  if (method !== "GET" && !isSameOrigin(request)) {
    return errorResponse("Forbidden request origin", 403);
  }

  const { accessToken } = readSessionCookies(request);

  if (!accessToken) {
    return errorResponse("Unauthorized", 401);
  }

  const endpoint = resolveGatewayEndpoint(`/api/career/${joined}`);

  if (!endpoint) {
    return errorResponse("Career service is not configured", 503);
  }

  for (const name of route.query ?? []) {
    const value = request.nextUrl.searchParams.get(name);
    if (value !== null && value.length <= 200) {
      endpoint.searchParams.set(name, value);
    }
  }

  let body: string | undefined;

  if (HAS_BODY.includes(method)) {
    const parsed = await readJsonBody(request, route.maxBody ?? MAX_BODY_BYTES);
    if (!parsed.ok) {
      return errorResponse(parsed.message, parsed.status);
    }
    body = parsed.body;
  }

  try {
    const upstream = await fetch(endpoint, {
      method,
      headers: {
        ...gatewayClientHeaders(request),
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (upstream.status === 401) {
      return errorResponse("Unauthorized", 401);
    }

    if (upstream.status === 403) {
      return errorResponse("Forbidden", 403);
    }

    if (upstream.status === 429) {
      return errorResponse("Too many requests, please slow down", 429);
    }

    if (upstream.status >= 500) {
      // Gateway already maps upstream outages to 502/503/504.
      const status = [502, 503, 504].includes(upstream.status)
        ? upstream.status
        : 502;
      return errorResponse("Career service is temporarily unavailable", status);
    }

    // 2xx and expected 4xx (400 validation, 404, 409) carry the
    // service's own client-safe envelope: pass it through.
    const raw: unknown = await upstream.json().catch(() => null);

    if (
      raw === null ||
      typeof raw !== "object" ||
      typeof (raw as { code?: unknown }).code !== "string"
    ) {
      return errorResponse("Invalid career service response", 502);
    }

    return NextResponse.json(raw, {
      status: upstream.status,
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    return isTimeoutError(error)
      ? errorResponse("Career service request timed out", 504)
      : errorResponse("Unable to connect to career service", 503);
  }
}

export function GET(request: NextRequest, context: RouteContext) {
  return proxy(request, context, "GET");
}

export function POST(request: NextRequest, context: RouteContext) {
  return proxy(request, context, "POST");
}

export function PUT(request: NextRequest, context: RouteContext) {
  return proxy(request, context, "PUT");
}

export function PATCH(request: NextRequest, context: RouteContext) {
  return proxy(request, context, "PATCH");
}

export function DELETE(request: NextRequest, context: RouteContext) {
  return proxy(request, context, "DELETE");
}
