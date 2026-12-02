import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";

import { AdminPage } from "@/features/auth/components/admin-page";
import { LoadError, MAIN, Pagination, StatusBadge } from "@/features/users/components/shared";
import { loadUsers } from "@/features/users/lib/admin-api";
import { formatDate, parseListParams, STATUS_LABELS, STATUSES } from "@/features/users/lib/types";

export const metadata: Metadata = { title: "User" };

type Props = PageProps<"/">;

export default function UsersPage({ searchParams }: Props) {
  return (
    <AdminPage>
      <Users searchParams={searchParams} />
    </AdminPage>
  );
}

async function Users({ searchParams }: Pick<Props, "searchParams">) {
  const params = parseListParams(await searchParams);
  const result = await loadUsers(params);
  const filters: Record<string, string> = {};
  if (params.query) filters.query = params.query;
  if (params.status) filters.status = params.status;

  return (
    <main className={MAIN}>
      <h1 className="text-2xl font-semibold">User</h1>

      <form key={JSON.stringify(filters)} action="/" className="flex flex-col gap-3 sm:flex-row">
        <Input
          name="query"
          type="search"
          defaultValue={params.query}
          maxLength={100}
          aria-label="Cari email atau username"
          placeholder="Cari email atau username"
          className="h-10 sm:max-w-sm"
        />
        <select
          name="status"
          defaultValue={params.status ?? ""}
          aria-label="Status"
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="">Semua status</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <Button type="submit" className="h-10 px-5">
          Cari
        </Button>
      </form>

      {result.status !== "ok" ? (
        <LoadError status={result.status} />
      ) : result.data.items.length === 0 ? (
        <p className="rounded-xl border border-border p-6 text-muted-foreground">
          Tidak ada user yang cocok.{" "}
          <Link href="/" prefetch={false} className="text-foreground underline underline-offset-4">
            Lihat semua
          </Link>
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{result.data.totalItems} user</p>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {result.data.items.map((user) => (
              <li key={user.id}>
                <Link
                  href={`/users/${user.id}`}
                  prefetch={false}
                  className="grid gap-2 px-4 py-3 hover:bg-muted/50 sm:grid-cols-[1fr_auto_11rem] sm:items-center sm:gap-6"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {user.username}
                      {user.role === "ADMIN" && (
                        <span className="ml-2 text-xs font-semibold text-muted-foreground">ADMIN</span>
                      )}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">{user.email}</span>
                  </span>
                  <span>
                    <StatusBadge status={user.status} />
                  </span>
                  <span className="text-xs text-muted-foreground sm:text-right">
                    {formatDate(user.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination path="/" params={filters} page={params.page} totalPages={result.data.totalPages} />
        </>
      )}
    </main>
  );
}
