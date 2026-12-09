import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  NO_STORE_HEADERS,
  clearSessionCookies,
  gatewayClientHeaders,
  isSameOrigin,
  isTimeoutError,
  postToGateway,
  readSessionCookies,
  resolveGatewayEndpoint,
} from "@/features/auth/lib/auth-upstream";

const requestSchema = z.strictObject({
  password: z.string().min(1).max(100),
});

const MAX_MESSAGE_LENGTH = 200;

function reply(status: number, message: string) {
  return NextResponse.json({ code: String(status), message }, { status, headers: NO_STORE_HEADERS });
}

/** Auth's message, if it is short text. */
async function readMessage(upstream: Response, fallback: string): Promise<string> {
  const body: unknown = await upstream.json().catch(() => null);
  if (
    typeof body === "object" &&
    body !== null &&
    "message" in body &&
    typeof body.message === "string" &&
    body.message.length > 0 &&
    body.message.length <= MAX_MESSAGE_LENGTH
  ) {
    return body.message;
  }
  return fallback;
}

/** Deletes the signed-in user's account. Auth checks the password and deletes the career data first. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return reply(403, "Forbidden request origin");
  }

  const { accessToken } = readSessionCookies(request);
  if (!accessToken) {
    return reply(401, "Unauthorized");
  }

  const body: unknown = await request.json().catch(() => null);
  const validation = requestSchema.safeParse(body);
  if (!validation.success) {
    return reply(400, "Please enter your password");
  }

  const endpoint = resolveGatewayEndpoint("/api/auth/account/delete");
  if (!endpoint) {
    return reply(503, "Account deletion is not available right now");
  }

  try {
    const upstream = await postToGateway(endpoint, {
      accessToken,
      body: validation.data,
      clientHeaders: gatewayClientHeaders(request),
    });

    if (upstream.status === 200) {
      // The account is gone: drop the session cookies in this browser too.
      const response = reply(200, "Account deleted");
      clearSessionCookies(response);
      return response;
    }

    if (upstream.status === 401) {
      return reply(401, "Unauthorized");
    }

    if (upstream.status === 400 || upstream.status === 503) {
      return reply(
        upstream.status,
        await readMessage(upstream, "Your account was not deleted. Please try again.")
      );
    }

    if (upstream.status === 429) {
      return reply(429, "Too many attempts. Please wait 15 minutes and try again.");
    }

    return reply(502, "Your account was not deleted. Please try again.");
  } catch (error) {
    return isTimeoutError(error)
      ? reply(504, "The request timed out. Please check whether your account still exists before trying again.")
      : reply(503, "Unable to connect to the server. Your account was not deleted.");
  }
}
