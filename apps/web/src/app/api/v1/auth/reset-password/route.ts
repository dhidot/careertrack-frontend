import { NextResponse, type NextRequest } from "next/server";

import {
  NO_STORE_HEADERS,
  gatewayClientHeaders,
  isSameOrigin,
  isTimeoutError,
  postToGateway,
  resolveGatewayEndpoint,
} from "@/features/auth/lib/auth-upstream";
import {
  INVALID_RESET_LINK,
  resetPasswordRequestSchema,
} from "@/features/auth/schemas/password-reset-schema";

const MAX_MESSAGE_LENGTH = 200;

function reply(status: number, message: string) {
  return NextResponse.json(
    { code: String(status), message },
    { status, headers: NO_STORE_HEADERS }
  );
}

/** Auth's 400 message: a bad link, or why the new password was refused. */
async function readMessage(upstream: Response): Promise<string> {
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
  return "Please check your new password and try again.";
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return reply(403, "Forbidden request origin");
  }

  // The token travels only in the JSON body, never in the URL.
  const body: unknown = await request.json().catch(() => null);
  const validation = resetPasswordRequestSchema.safeParse(body);

  if (!validation.success) {
    const tokenIssue = validation.error.issues.some((issue) => issue.path[0] === "token");
    return reply(
      400,
      tokenIssue
        ? INVALID_RESET_LINK
        : (validation.error.issues[0]?.message ?? "Please check your new password and try again.")
    );
  }

  const endpoint = resolveGatewayEndpoint("/api/auth/reset-password");

  if (!endpoint) {
    return reply(503, "Password reset is not available right now");
  }

  try {
    const upstream = await postToGateway(endpoint, {
      body: validation.data,
      clientHeaders: gatewayClientHeaders(request),
    });

    if (upstream.status === 200) {
      // Auth logged the account out everywhere. Nothing to set here:
      // the user signs in again with the new password.
      return reply(200, "Password reset successfully");
    }

    if (upstream.status === 400) {
      return reply(400, await readMessage(upstream));
    }

    if (upstream.status === 429) {
      return reply(429, "Too many requests. Please wait a minute and try again.");
    }

    return reply(502, "Password reset is temporarily unavailable");
  } catch (error) {
    return isTimeoutError(error)
      ? reply(504, "The request timed out. Please try again.")
      : reply(503, "Unable to connect to the server. Please try again.");
  }
}
