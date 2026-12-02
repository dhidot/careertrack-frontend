"use client";

import { useEffect, useState } from "react";

import { goTo, recoverSession, reloadPage } from "../lib/session-client";
import { SignOutButton } from "./sign-out-button";
import { StatusPage } from "./status-page";

export function SessionRecovery() {
  const [problem, setProblem] = useState<"forbidden" | "unavailable" | null>(null);

  useEffect(() => {
    let active = true;
    void recoverSession().then((result) => {
      if (!active) return;
      if (result === "ok") reloadPage();
      else if (result === "unauthenticated") goTo("/login");
      else setProblem(result);
    });
    return () => {
      active = false;
    };
  }, []);

  if (problem === "forbidden") {
    return (
      <StatusPage title="Akses ditolak">
        <SignOutButton />
      </StatusPage>
    );
  }
  return (
    <StatusPage title={problem ? "Layanan sedang bermasalah" : "Memeriksa sesi..."}>
      {problem && (
        <p className="text-muted-foreground">Coba muat ulang halaman ini nanti.</p>
      )}
    </StatusPage>
  );
}
