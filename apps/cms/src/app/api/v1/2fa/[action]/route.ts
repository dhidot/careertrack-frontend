import type { NextRequest } from "next/server";
import { z } from "zod";

import { call, clientHeaders, isSameOrigin, json, readTokens } from "@/features/auth/lib/upstream";
import { recoveryCodesSchema, setupSchema } from "@/features/two-factor/lib/types";

const SCHEMAS: Record<string, z.ZodType | null> = {
  setup: setupSchema,
  confirm: recoveryCodesSchema,
  verify: null,
};

const bodySchema = z.strictObject({ code: z.string().trim().min(1).max(40) });

const MESSAGES: Record<number, string> = {
  400: "Kode salah atau sudah dipakai. Tunggu kode berikutnya.",
  401: "Sesi berakhir.",
  403: "Akses ditolak.",
  409: "Langkah ini tidak bisa dilakukan sekarang. Muat ulang halaman.",
  429: "Terlalu banyak percobaan. Coba lagi dalam 15 menit.",
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ action: string }> }
) {
  if (!isSameOrigin(request)) return json(403, "Permintaan ditolak.");

  const { action } = await params;
  if (!Object.hasOwn(SCHEMAS, action)) return json(404, "Halaman tidak ditemukan.");

  const body = await request.json().catch(() => null);
  const code = bodySchema.safeParse(body);
  if (action !== "setup" && !code.success) return json(400, "Isi kodenya dulu.");

  const { accessToken } = readTokens(request);
  if (!accessToken) return json(401, MESSAGES[401]);

  try {
    const response = await call("POST", `/api/admin/2fa/${action}`, {
      accessToken,
      body: code.success && action !== "setup" ? code.data : undefined,
      headers: clientHeaders(request),
    });
    if (MESSAGES[response.status]) return json(response.status, MESSAGES[response.status]);
    if (response.status !== 200) throw new Error("upstream");
    const schema = SCHEMAS[action];
    if (!schema) return json(200, "Berhasil.");
    const reply: { data?: unknown } | null = await response.json();
    return json(200, "Berhasil.", schema.parse(reply?.data));
  } catch {
    return json(503, "Layanan sedang bermasalah. Muat ulang halaman.");
  }
}
