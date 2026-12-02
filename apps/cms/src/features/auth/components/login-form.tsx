"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import { goTo } from "../lib/session-client";

const INPUT = "h-11 bg-muted/50 px-4";

export function LoginForm() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    if (!email || !password) {
      setError("Isi email dan password.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ email, password }),
      });
      if (response.status === 200) {
        goTo("/");
        return;
      }
      const body = await response.json().catch(() => null);
      setError(
        typeof body?.message === "string"
          ? body.message
          : "Gagal masuk. Coba lagi."
      );
    } catch {
      setError("Tidak bisa terhubung ke server. Coba lagi.");
    }
    setBusy(false);
  }

  return (
    // method="post": without JavaScript the password never lands in the URL.
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          disabled={busy}
          className={INPUT}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            disabled={busy}
            className={`${INPUT} pr-24`}
          />
          <button
            type="button"
            aria-label={visible ? "Sembunyikan password" : "Lihat password"}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-3 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            {visible ? "Sembunyikan" : "Lihat"}
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <Button
        type="submit"
        disabled={busy}
        aria-busy={busy}
        className="h-12 w-full text-sm font-semibold"
      >
        {busy ? "Memeriksa..." : "Masuk"}
      </Button>
    </form>
  );
}
