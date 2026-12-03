import type { ReactNode } from "react";

import { TwoFactorGate } from "@/features/two-factor/components/two-factor-gate";
import { getTwoFactorStatus } from "@/features/two-factor/lib/status";
import { AdminNav } from "@/features/users/components/admin-nav";

import { getServerSession } from "../lib/session-server";
import { AdminBrand } from "./admin-brand";
import { AdminThemeToggle } from "./admin-theme-toggle";
import { SessionRecovery } from "./session-recovery";
import { SignOutButton } from "./sign-out-button";
import { StatusPage } from "./status-page";

/** Only renders its children for an administrator. Use through AdminPage. */
export async function SessionGuard({ children }: { children: ReactNode }) {
  const session = await getServerSession();

  // Renews the session in the browser, then loads this same page again.
  if (session.status === "unauthenticated") return <SessionRecovery />;
  if (session.status === "forbidden") {
    return (
      <StatusPage title="Akses ditolak">
        <p className="text-muted-foreground">Akun ini bukan akun admin.</p>
        <SignOutButton />
      </StatusPage>
    );
  }
  const twoFactor =
    session.status === "authenticated" ? await getTwoFactorStatus() : null;
  if (session.status !== "authenticated" || !twoFactor) {
    return (
      <StatusPage title="Layanan sedang bermasalah">
        <p className="text-muted-foreground">Coba muat ulang halaman ini nanti.</p>
      </StatusPage>
    );
  }

  // Auth enforces this too; here it decides which page to show.
  if (!twoFactor.verified && (twoFactor.enrolled || twoFactor.required)) {
    return <TwoFactorGate enrolled={twoFactor.enrolled} />;
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <AdminBrand />
          <AdminNav />
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <span className="truncate text-sm text-muted-foreground">
            {session.user.username}
          </span>
          <AdminThemeToggle />
          <SignOutButton />
        </div>
      </header>
      {children}
    </>
  );
}
