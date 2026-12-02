import type { Metadata } from "next";
import Link from "next/link";

import { AdminPage } from "@/features/auth/components/admin-page";
import { AuditList, LoadError, MAIN, Pagination, StatusBadge } from "@/features/users/components/shared";
import { UserActions } from "@/features/users/components/user-actions";
import { loadAudit, loadUser } from "@/features/users/lib/admin-api";
import { formatDate, parseListParams, UUID_PATTERN } from "@/features/users/lib/types";

export const metadata: Metadata = { title: "Detail user" };

type Props = PageProps<"/users/[id]">;

export default function UserPage(props: Props) {
  return (
    <AdminPage>
      <Detail {...props} />
    </AdminPage>
  );
}

async function Detail({ params, searchParams }: Props) {
  const { id } = await params;
  const { page } = parseListParams(await searchParams);
  const [user, audit] = UUID_PATTERN.test(id)
    ? await Promise.all([loadUser(id), loadAudit({ targetUserId: id, page })])
    : [{ status: "not-found" as const }, null];

  return (
    <main className={MAIN}>
      <Link href="/" prefetch={false} className="text-sm text-muted-foreground hover:text-foreground">
        ← Semua user
      </Link>

      {user.status !== "ok" ? (
        <LoadError status={user.status} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold break-all">{user.data.username}</h1>
            <StatusBadge status={user.data.status} />
          </div>
          <dl className="grid gap-4 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-2 sm:p-5">
            <Field label="Email" value={user.data.email} />
            <Field label="Email terverifikasi" value={user.data.emailVerified ? "Ya" : "Belum"} />
            <Field label="Peran" value={user.data.role ?? "-"} />
            <Field label="Daftar" value={formatDate(user.data.createdAt)} />
          </dl>
          <UserActions user={user.data} />
        </>
      )}

      {audit && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Riwayat</h2>
          {audit.status === "ok" ? (
            <>
              <AuditList events={audit.data.items} showTarget={false} />
              <Pagination path={`/users/${id}`} page={page} totalPages={audit.data.totalPages} />
            </>
          ) : (
            <LoadError status={audit.status} />
          )}
        </section>
      )}
    </main>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-all">{value}</dd>
    </div>
  );
}
