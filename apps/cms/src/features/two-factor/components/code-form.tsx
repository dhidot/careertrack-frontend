"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import { postTwoFactor } from "../lib/client";

export function CodeForm({
  action,
  button,
  onDone,
}: {
  action: "confirm" | "verify";
  button: string;
  onDone: (data: unknown) => void;
}) {
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code")).replace(/[\s-]/g, "");
    if (recovery ? !code : !/^\d{6}$/.test(code)) {
      setError(recovery ? "Isi kode cadangannya." : "Isi 6 angka dari aplikasi di HP.");
      return;
    }
    setBusy(true);
    setError(null);
    const reply = await postTwoFactor(action, code);
    if (reply.ok) {
      onDone(reply.data);
      return;
    }
    setError(reply.message);
    setBusy(false);
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="code">{recovery ? "Kode cadangan" : "Kode 6 angka"}</Label>
        <Input
          key={recovery ? "recovery" : "code"}
          id="code"
          name="code"
          inputMode={recovery ? "text" : "numeric"}
          autoComplete={recovery ? "off" : "one-time-code"}
          maxLength={recovery ? 40 : 7}
          autoFocus
          disabled={busy}
          className="h-12 bg-muted/50 px-4 text-center font-mono text-lg tracking-widest"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy} aria-busy={busy} className="h-12 w-full text-sm font-semibold">
        {busy ? "Memeriksa..." : button}
      </Button>
      {action === "verify" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setRecovery(!recovery);
            setError(null);
          }}
          className="w-full text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {recovery ? "Pakai kode dari HP" : "HP tidak ada? Pakai kode cadangan"}
        </button>
      )}
    </form>
  );
}
