import "server-only";

import { cookies } from "next/headers";

import { ACCESS_COOKIE, call } from "@/features/auth/lib/upstream";

import { statusSchema, type TwoFactorStatus } from "./types";

/** Null when the status cannot be read; the guard then shows nothing. */
export async function getTwoFactorStatus(): Promise<TwoFactorStatus | null> {
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;
  try {
    const response = await call("GET", "/api/admin/2fa", { accessToken });
    if (response.status !== 200) return null;
    const body: { data?: unknown } | null = await response.json();
    const parsed = statusSchema.safeParse(body?.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
