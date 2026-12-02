import { Suspense, type ReactNode } from "react";

import { SessionGuard } from "./session-guard";
import { StatusPage } from "./status-page";

/**
 * Wrap every admin page in this, inside page.tsx. A layout is not enough:
 * Next.js sends a page's content even when its layout does not show it.
 */
export function AdminPage({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<StatusPage title="Memeriksa sesi..." />}>
      <SessionGuard>{children}</SessionGuard>
    </Suspense>
  );
}
