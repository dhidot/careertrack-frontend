"use client";

import { goTo, recoverSession } from "@/features/auth/lib/session-client";

export type Reply =
  | { ok: true; data: unknown }
  | { ok: false; message: string };

function post(action: string, code?: string) {
  return fetch(`/api/v1/2fa/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    body: JSON.stringify(code === undefined ? {} : { code }),
  });
}

export async function postTwoFactor(
  action: "setup" | "confirm" | "verify",
  code?: string
): Promise<Reply> {
  try {
    let response = await post(action, code);
    if (response.status === 401) {
      // Rejected before the code was checked, so one retry is safe.
      const session = await recoverSession();
      if (session === "unauthenticated") goTo("/login");
      if (session === "ok") response = await post(action, code);
    }
    const body = await response.json().catch(() => null);
    if (response.status === 200) return { ok: true, data: body?.data };
    return {
      ok: false,
      message: typeof body?.message === "string" ? body.message : "Gagal. Coba lagi.",
    };
  } catch {
    return { ok: false, message: "Koneksi terputus. Muat ulang halaman." };
  }
}
