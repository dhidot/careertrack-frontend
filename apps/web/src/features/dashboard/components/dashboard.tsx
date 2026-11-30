"use client";

import { useEffect, useState } from "react";

import { Button } from "@careertrack/ui/components/button";

import { getDashboard } from "@/features/applications/lib/career-client";
import { useRefetchOnFocus } from "@/features/applications/lib/use-refetch-on-focus";
import type { DashboardData } from "@/features/applications/types";
import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import { DashboardOverview } from "./dashboard-overview";
import { DashboardContentSkeleton } from "./dashboard-skeleton";

type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: DashboardData };

/** Loads the overview numbers; refreshes when the user comes back to the tab. */
export function Dashboard({ username }: { username?: string }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  useRefetchOnFocus(() => setReloadKey((k) => k + 1), false);

  useEffect(() => {
    let active = true;
    void getDashboard().then((result) => {
      if (!active) return;
      if (result.ok) setState({ kind: "ready", data: result.data });
      else if (result.kind === "unauthenticated") navigateToLogin();
      else setState((previous) => (previous.kind === "ready" ? previous : { kind: "error", message: result.message }));
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  if (state.kind === "loading") return <DashboardContentSkeleton />;

  if (state.kind === "error") {
    return (
      <section className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8">
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
          <p>{state.message}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setState({ kind: "loading" });
              setReloadKey((k) => k + 1);
            }}
          >
            Try again
          </Button>
        </div>
      </section>
    );
  }

  return <DashboardOverview data={state.data} username={username} />;
}
