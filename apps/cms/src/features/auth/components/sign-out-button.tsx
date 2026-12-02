"use client";

import { useState } from "react";

import { Button } from "@careertrack/ui/components/button";

import { goTo, signOut } from "../lib/session-client";

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function onClick() {
    setBusy(true);
    setFailed(false);
    if (await signOut()) {
      goTo("/login");
      return;
    }
    setFailed(true);
    setBusy(false);
  }

  return (
    <div className="flex items-center gap-3">
      {failed && (
        <span role="alert" className="text-sm text-destructive">
          Gagal keluar. Coba lagi.
        </span>
      )}
      <Button type="button" variant="outline" size="lg" disabled={busy} onClick={onClick}>
        {busy ? "Keluar..." : "Keluar"}
      </Button>
    </div>
  );
}
