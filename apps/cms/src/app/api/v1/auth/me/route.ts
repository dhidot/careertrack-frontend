import type { NextRequest } from "next/server";

import { fetchSession, json, readTokens } from "@/features/auth/lib/upstream";

export async function GET(request: NextRequest) {
  const session = await fetchSession(readTokens(request).accessToken);
  switch (session.status) {
    case "authenticated":
      return json(200, "Success", session.user);
    case "unauthenticated":
      return json(401, "Sesi berakhir.");
    case "forbidden":
      return json(403, "Akses ditolak.");
    default:
      return json(503, "Layanan login sedang bermasalah.");
  }
}
