import "server-only";

import { cookies } from "next/headers";
import type { z } from "zod";

import { ACCESS_COOKIE, call } from "@/features/auth/lib/upstream";

import { auditEventSchema, pageOf, userSchema, type Status } from "./types";

export type Loaded<T> =
  | { status: "ok"; data: T }
  | { status: "not-found" | "rate-limited" | "unavailable" };

async function load<T>(path: string, schema: z.ZodType<T>): Promise<Loaded<T>> {
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!accessToken) return { status: "unavailable" };
  try {
    const response = await call("GET", path, { accessToken });
    if (response.status === 404) return { status: "not-found" };
    if (response.status === 429) return { status: "rate-limited" };
    if (response.status !== 200) return { status: "unavailable" };
    const body: { data?: unknown } | null = await response.json();
    const parsed = schema.safeParse(body?.data);
    return parsed.success
      ? { status: "ok", data: parsed.data }
      : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}

export function loadUsers(params: { query: string; status: Status | null; page: number }) {
  const search = new URLSearchParams({ page: String(params.page - 1), size: "20" });
  if (params.query) search.set("query", params.query);
  if (params.status) search.set("status", params.status);
  return load(`/api/admin/users?${search}`, pageOf(userSchema));
}

export function loadUser(id: string) {
  return load(`/api/admin/users/${id}`, userSchema);
}

export function loadAudit(params: { targetUserId?: string; page: number }) {
  const search = new URLSearchParams({ page: String(params.page - 1), size: "20" });
  if (params.targetUserId) search.set("targetUserId", params.targetUserId);
  return load(`/api/admin/audit?${search}`, pageOf(auditEventSchema));
}
