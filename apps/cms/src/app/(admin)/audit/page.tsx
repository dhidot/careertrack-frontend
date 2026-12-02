import type { Metadata } from "next";

import { AdminPage } from "@/features/auth/components/admin-page";
import { AuditList, LoadError, MAIN, Pagination } from "@/features/users/components/shared";
import { loadAudit } from "@/features/users/lib/admin-api";
import { parseListParams } from "@/features/users/lib/types";

export const metadata: Metadata = { title: "Riwayat" };

type Props = PageProps<"/audit">;

export default function AuditPage({ searchParams }: Props) {
  return (
    <AdminPage>
      <Audit searchParams={searchParams} />
    </AdminPage>
  );
}

async function Audit({ searchParams }: Pick<Props, "searchParams">) {
  const { page } = parseListParams(await searchParams);
  const result = await loadAudit({ page });
  return (
    <main className={MAIN}>
      <h1 className="text-2xl font-semibold">Riwayat tindakan admin</h1>
      {result.status === "ok" ? (
        <>
          <AuditList events={result.data.items} showTarget />
          <Pagination path="/audit" page={page} totalPages={result.data.totalPages} />
        </>
      ) : (
        <LoadError status={result.status} />
      )}
    </main>
  );
}
