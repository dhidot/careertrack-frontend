import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { getServerSession } from "../lib/session-server";
import { AdminBrand } from "./admin-brand";
import { AdminThemeToggle } from "./admin-theme-toggle";
import { SignOutButton } from "./sign-out-button";
import { StatusPage } from "./status-page";

/** Only renders its children for an administrator. Use through AdminPage. */
export async function SessionGuard({ children }: { children: ReactNode }) {
  const session = await getServerSession();

  if (session.status === "unauthenticated") redirect("/session/recover");
  if (session.status === "forbidden") {
    return (
      <StatusPage title="Akses ditolak">
        <p className="text-muted-foreground">Akun ini bukan akun admin.</p>
        <SignOutButton />
      </StatusPage>
    );
  }
  if (session.status !== "authenticated") {
    return (
      <StatusPage title="Layanan sedang bermasalah">
        <p className="text-muted-foreground">Coba muat ulang halaman ini nanti.</p>
      </StatusPage>
    );
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 sm:px-6">
        <AdminBrand />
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
