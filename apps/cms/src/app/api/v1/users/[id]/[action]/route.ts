import type { NextRequest } from "next/server";
import { z } from "zod";

import { call, clientHeaders, isSameOrigin, json, readTokens } from "@/features/auth/lib/upstream";
import { ACTIONS, REASON_MAX, UUID_PATTERN } from "@/features/users/lib/types";

const bodySchema = z.strictObject({ reason: z.string().trim().max(REASON_MAX) });

const MESSAGES: Record<number, string> = {
  400: "Data tidak valid.",
  401: "Sesi berakhir.",
  403: "Kamu tidak punya izin untuk tindakan ini.",
  404: "User tidak ditemukan.",
  409: "Tindakan ini tidak bisa dilakukan pada status akun sekarang. Muat ulang halaman.",
  429: "Terlalu banyak permintaan. Coba lagi sebentar lagi.",
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; action: string }> }
) {
  if (!isSameOrigin(request)) return json(403, "Permintaan ditolak.");

  const { id, action } = await params;
  if (!UUID_PATTERN.test(id) || !ACTIONS.some((value) => value === action)) {
    return json(404, "Halaman tidak ditemukan.");
  }
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success || (action !== "revoke-sessions" && !body.data.reason)) {
    return json(400, "Alasan wajib diisi, paling banyak 500 huruf.");
  }
  const { accessToken } = readTokens(request);
  if (!accessToken) return json(401, MESSAGES[401]);

  let status: number;
  try {
    // Auth checks the ADMIN role and the permission for each action.
    const response = await call("POST", `/api/admin/users/${id}/${action}`, {
      accessToken,
      body: body.data,
      headers: clientHeaders(request),
    });
    status = response.status;
  } catch {
    status = 504;
  }
  if (status === 200) return json(200, "Berhasil.");
  if (MESSAGES[status]) return json(status, MESSAGES[status]);
  // The change may or may not have been saved before the failure.
  return json(503, "Belum pasti tersimpan. Muat ulang halaman sebelum mencoba lagi.");
}
