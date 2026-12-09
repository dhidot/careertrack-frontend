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
  FORGOT_PASSWORD_SENT,
  forgotPasswordSchema,
} from "@/features/auth/schemas/password-reset-schema";

// Same answer whether or not the email has an account (see FORGOT_PASSWORD_SENT).

function reply(status: number, message: string) {
  return NextResponse.json(
    { code: String(status), message },
    { status, headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return reply(403, "Forbidden request origin");
  }

  const body: unknown = await request.json().catch(() => null);
  const validation = forgotPasswordSchema.safeParse(body);

  if (!validation.success) {
    return reply(400, "Please enter a valid email address");
  }

  const endpoint = resolveGatewayEndpoint("/api/auth/forgot-password");

  if (!endpoint) {
    return reply(503, "Password reset is not available right now");
  }

  try {
    const upstream = await postToGateway(endpoint, {
      body: validation.data,
      clientHeaders: gatewayClientHeaders(request),
    });

    if (upstream.status === 200) {
      return reply(200, FORGOT_PASSWORD_SENT);
    }

    if (upstream.status === 429) {
      return reply(429, "Too many requests. Please wait a minute and try again.");
    }

    if (upstream.status === 400) {
      return reply(400, "Please enter a valid email address");
    }

    return reply(502, "Password reset is temporarily unavailable");
  } catch (error) {
    return isTimeoutError(error)
      ? reply(504, "The request timed out. Please try again.")
      : reply(503, "Unable to connect to the server. Please try again.");
  }
}
