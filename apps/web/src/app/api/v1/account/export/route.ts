import { NextResponse, type NextRequest } from "next/server";

import {
  NO_STORE_HEADERS,
  gatewayClientHeaders,
  isTimeoutError,
  readSessionCookies,
  resolveGatewayEndpoint,
} from "@/features/auth/lib/auth-upstream";

const TIMEOUT_MS = 15_000;

function reply(status: number, message: string) {
  return NextResponse.json({ code: String(status), message }, { status, headers: NO_STORE_HEADERS });
}

type Part = { status: number; data: unknown };

/** GET one part of the export from the gateway, with the user's token. */
async function fetchPart(request: NextRequest, path: string, accessToken: string): Promise<Part> {
  const endpoint = resolveGatewayEndpoint(path);
  if (!endpoint) {
    return { status: 503, data: null };
  }
  const upstream = await fetch(endpoint, {
    method: "GET",
    headers: {
      ...gatewayClientHeaders(request),
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body: unknown = await upstream.json().catch(() => null);
  const data =
    typeof body === "object" && body !== null && "data" in body ? body.data : null;
  return { status: upstream.status, data };
}

/** One file with everything: the account from Auth, the career data from Career. */
export async function GET(request: NextRequest) {
  const { accessToken } = readSessionCookies(request);
  if (!accessToken) {
    return reply(401, "Unauthorized");
  }

  try {
    const [account, career] = await Promise.all([
      fetchPart(request, "/api/auth/account/export", accessToken),
      fetchPart(request, "/api/career/account/export", accessToken),
    ]);

    if (account.status === 401 || career.status === 401) {
      return reply(401, "Unauthorized");
    }
    if (account.status === 429 || career.status === 429) {
      return reply(429, "Too many requests. Please wait a minute and try again.");
    }
    if (account.status !== 200 || career.status !== 200 || !account.data || !career.data) {
      return reply(502, "We could not collect your data right now. Please try again.");
    }

    return NextResponse.json(
      {
        code: "200",
        data: {
          exportedAt: new Date().toISOString(),
          account: account.data,
          career: career.data,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return isTimeoutError(error)
      ? reply(504, "The request timed out. Please try again.")
      : reply(503, "Unable to connect to the server. Please try again.");
  }
}
