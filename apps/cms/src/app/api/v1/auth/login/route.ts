import type { NextRequest } from "next/server";
import { z } from "zod";

import {
  clientHeaders,
  fetchSession,
  isSameOrigin,
  json,
  login,
  revoke,
  setSessionCookies,
} from "@/features/auth/lib/upstream";

const bodySchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(1).max(200),
});

// Same answer for a wrong password and for a non-admin account, so the
// page does not reveal which accounts are administrators.
const REJECTED = "Email atau password salah.";
const UNAVAILABLE = "Layanan login sedang bermasalah. Coba lagi nanti.";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json(403, "Permintaan ditolak.");

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return json(400, "Data login tidak valid.");

  const headers = clientHeaders(request);
  const result = await login(body.data.email, body.data.password, headers);
  if (result.status === "rejected") return json(401, REJECTED);
  if (result.status === "rate-limited") {
    return json(429, "Terlalu banyak percobaan. Coba lagi sebentar lagi.");
  }
  if (result.status !== "ok") return json(503, UNAVAILABLE);

  const session = await fetchSession(result.tokens.accessToken);
  if (session.status !== "authenticated") {
    await revoke(result.tokens, headers);
    return session.status === "unavailable"
      ? json(503, UNAVAILABLE)
      : json(401, REJECTED);
  }

  const response = json(200, "Berhasil masuk.");
  setSessionCookies(response, result.tokens);
  return response;
}
