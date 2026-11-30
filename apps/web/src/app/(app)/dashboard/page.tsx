"use client";

import { useAuth } from "@/features/auth/components/auth-provider";
import { Dashboard } from "@/features/dashboard/components/dashboard";

export default function DashboardPage() {
  const { user } = useAuth();

  return <Dashboard username={user?.username} />;
}
