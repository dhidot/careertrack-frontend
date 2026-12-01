import { NextResponse, type NextRequest } from "next/server";

/**
 * Signed-in visitors who open the bare domain go straight
 * to their dashboard instead of the marketing page.
 *
 * Only cookie presence is checked here, so the landing page
 * stays static and no request reaches the gateway. The access
 * cookie expires together with its token, and /dashboard's
 * server guard does the real verification: it shows the
 * dashboard, recovers the session from the refresh cookie,
 * or sends the visitor to /login.
 */
const SESSION_COOKIES = [
  "careertrack_access",
  "careertrack_refresh",
] as const;

export function proxy(request: NextRequest) {
  const hasSession = SESSION_COOKIES.some((name) =>
    request.cookies.has(name)
  );

  if (!hasSession) {
    return NextResponse.next();
  }

  return NextResponse.redirect(
    new URL("/dashboard", request.url)
  );
}

export const config = {
  // Exactly "/", nothing else.
  matcher: "/",
};
