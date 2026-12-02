import type { NextRequest } from "next/server";

import {
  clientHeaders,
  isSameOrigin,
  json,
  readTokens,
  refresh,
  setSessionCookies,
} from "@/features/auth/lib/upstream";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json(403, "Permintaan ditolak.");

  const { refreshToken } = readTokens(request);
  if (!refreshToken) return json(401, "Sesi berakhir.");

  const result = await refresh(refreshToken, clientHeaders(request));
  if (result.status === "rejected") return json(401, "Sesi berakhir.");
  if (result.status === "rate-limited") return json(429, "Coba lagi sebentar lagi.");
  if (result.status !== "ok") return json(503, "Layanan login sedang bermasalah.");

  // The old refresh token is already used up, so always store the new pair.
  // Every page and /me still check the ADMIN role.
  const response = json(200, "Sesi diperbarui.");
  setSessionCookies(response, result.tokens);
  return response;
}
