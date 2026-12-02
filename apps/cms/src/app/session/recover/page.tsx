import type { Metadata } from "next";

import { SessionRecovery } from "@/features/auth/components/session-recovery";

export const metadata: Metadata = { title: "Memeriksa sesi" };

export default function RecoverPage() {
  return <SessionRecovery />;
}
