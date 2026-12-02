import { z } from "zod";

export const STATUSES = ["ACTIVE", "SUSPENDED", "PENDING_VERIFICATION"] as const;
export type Status = (typeof STATUSES)[number];

export const ACTIONS = ["suspend", "reactivate", "revoke-sessions"] as const;
export type Action = (typeof ACTIONS)[number];

export const REASON_MAX = 500;
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const userSchema = z.object({
  id: z.string().regex(UUID_PATTERN),
  username: z.string(),
  email: z.string(),
  role: z.enum(["USER", "ADMIN"]).nullable(),
  status: z.enum(STATUSES),
  emailVerified: z.boolean(),
  createdAt: z.string().nullable(),
});
export type User = z.infer<typeof userSchema>;

export const auditEventSchema = z.object({
  id: z.string(),
  actorUsername: z.string(),
  action: z.string(),
  targetUserId: z.string().regex(UUID_PATTERN),
  targetUsername: z.string(),
  reason: z.string().nullable(),
  createdAt: z.string(),
});
export type AuditEvent = z.infer<typeof auditEventSchema>;

export function pageOf<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    page: z.number(),
    totalItems: z.number(),
    totalPages: z.number(),
  });
}

export const STATUS_LABELS: Record<Status, string> = {
  ACTIVE: "Aktif",
  SUSPENDED: "Diblokir",
  PENDING_VERIFICATION: "Belum verifikasi",
};

export const AUDIT_LABELS: Record<string, string> = {
  USER_SUSPENDED: "Memblokir",
  USER_REACTIVATED: "Mengaktifkan lagi",
  ALL_SESSIONS_REVOKED: "Mengeluarkan dari semua perangkat",
};

const DATE = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

export function formatDate(value: string | null): string {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? `${DATE.format(date)} WIB` : "-";
}

type Param = string | string[] | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value) ?? "";

/** Anything unexpected in the URL falls back to a safe default. */
export function parseListParams(params: Record<string, Param>) {
  const page = first(params.page);
  const status = first(params.status);
  return {
    query: first(params.query).trim().slice(0, 100),
    status: STATUSES.find((value) => value === status) ?? null,
    page: /^[1-9]\d{0,3}$/.test(page) ? Number(page) : 1,
  };
}
