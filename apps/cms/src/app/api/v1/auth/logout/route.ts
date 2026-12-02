import type { NextRequest } from "next/server";

import {
  clearSessionCookies,
  clientHeaders,
  isSameOrigin,
  json,
  readTokens,
  refresh,
  revoke,
} from "@/features/auth/lib/upstream";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json(403, "Permintaan ditolak.");

  const headers = clientHeaders(request);
  const { accessToken, refreshToken } = readTokens(request);
  let revoked = false;
  if (refreshToken) {
    const first = accessToken
      ? await revoke({ accessToken, refreshToken }, headers)
      : "expired";
    revoked = first === "ok";
    if (first === "expired") {
      // Logout needs a valid access token, so renew once.
      const renewed = await refresh(refreshToken, headers);
      revoked =
        renewed.status === "ok" &&
        (await revoke(renewed.tokens, headers)) === "ok";
    }
  }

  // This browser is always signed out, even when Auth is down.
  const response = json(200, "Berhasil keluar.", { sessionRevoked: revoked });
  clearSessionCookies(response);
  return response;
}
