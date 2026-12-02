import Link from "next/link";

import { AUDIT_LABELS, formatDate, STATUS_LABELS, type AuditEvent, type Status } from "../lib/types";
import type { Loaded } from "../lib/admin-api";

export const MAIN = "mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6";

const STATUS_STYLE: Record<Status, string> = {
  ACTIVE: "border-step-passed/40 text-step-passed",
  SUSPENDED: "border-destructive/40 text-destructive",
  PENDING_VERIFICATION: "border-border text-muted-foreground",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_STYLE[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function LoadError({ status }: { status: Exclude<Loaded<unknown>["status"], "ok"> }) {
  return (
    <p role="alert" className="rounded-xl border border-border p-6 text-muted-foreground">
      {status === "not-found"
        ? "User tidak ditemukan."
        : status === "rate-limited"
          ? "Terlalu banyak permintaan. Tunggu sebentar, lalu muat ulang."
          : "Data tidak bisa dimuat. Muat ulang halaman ini."}
    </p>
  );
}

export function Pagination({
  path,
  params,
  page,
  totalPages,
}: {
  path: string;
  params?: Record<string, string>;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;
  const href = (target: number) =>
    `${path}?${new URLSearchParams({ ...params, page: String(target) })}`;
  const style = "rounded-lg border border-border px-3 py-1.5 hover:bg-muted";
  return (
    <nav aria-label="Halaman" className="flex items-center gap-3 text-sm">
      {page > 1 && (
        <Link prefetch={false} href={href(Math.min(page - 1, totalPages))} className={style}>
          Sebelumnya
        </Link>
      )}
      <span className="text-muted-foreground">
        Halaman {page} dari {totalPages}
      </span>
      {page < totalPages && (
        <Link prefetch={false} href={href(page + 1)} className={style}>
          Berikutnya
        </Link>
      )}
    </nav>
  );
}

export function AuditList({ events, showTarget }: { events: AuditEvent[]; showTarget: boolean }) {
  if (events.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada riwayat.</p>;
  }
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {events.map((event) => (
        <li key={event.id} className="space-y-1 px-4 py-3 text-sm">
          <p className="break-words">
            <strong>{event.actorUsername}</strong>{" "}
            {(AUDIT_LABELS[event.action] ?? event.action).toLowerCase()}
            {showTarget && (
              <>
                {": "}
                <Link prefetch={false} href={`/users/${event.targetUserId}`} className="font-medium underline underline-offset-4">
                  {event.targetUsername}
                </Link>
              </>
            )}
          </p>
          {event.reason && <p className="break-words whitespace-pre-wrap">Alasan: {event.reason}</p>}
          <p className="text-xs text-muted-foreground">{formatDate(event.createdAt)}</p>
        </li>
      ))}
    </ul>
  );
}
