import type { Metadata } from "next";

import { AdminPage } from "@/features/auth/components/admin-page";
import { TwoFactorSetup } from "@/features/two-factor/components/two-factor-setup";
import { getTwoFactorStatus } from "@/features/two-factor/lib/status";
import { MAIN } from "@/features/users/components/shared";

export const metadata: Metadata = { title: "Keamanan" };

export default function SecurityPage() {
  return (
    <AdminPage>
      <Security />
    </AdminPage>
  );
}

async function Security() {
  const status = await getTwoFactorStatus();
  return (
    <main className={MAIN}>
      <h1 className="text-2xl font-semibold">Login dua langkah</h1>
      <div className="max-w-md rounded-xl border border-border bg-card p-5">
        {!status ? (
          <p role="alert">Data tidak bisa dimuat. Muat ulang halaman ini.</p>
        ) : status.enrolled ? (
          <p>Sudah aktif. Setiap login butuh kode dari HP-mu.</p>
        ) : (
          <TwoFactorSetup />
        )}
      </div>
    </main>
  );
}
