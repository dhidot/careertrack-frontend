"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import { announceSignedOut } from "@/features/auth/lib/session-sync";
import { getInputClassName } from "@/features/auth/components/form-fields";

import { deleteAccount, downloadMyData } from "../lib/account-client";

const card = "rounded-2xl border border-border bg-card surface p-6 space-y-4";

export function AccountSettings() {
  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 px-5 py-8 sm:px-8">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Account settings</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Get a copy of your data, or delete your account.
        </p>
      </div>

      <DownloadData />
      <DeleteAccount />
    </section>
  );
}

function DownloadData() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function download() {
    setBusy(true);
    setMessage(null);
    const result = await downloadMyData();
    setBusy(false);
    setMessage(
      result.ok
        ? { error: false, text: "Your file is downloading." }
        : { error: true, text: result.message }
    );
  }

  return (
    <div className={card}>
      <div className="space-y-1">
        <h3 className="text-lg font-semibold">Download your data</h3>
        <p className="text-sm leading-6 text-muted-foreground">
          One JSON file with your account, applications, steps, notes, history, templates, and CV
          builder content. Your CV PDF is not inside: download it from the{" "}
          <Link href="/cv" className="font-medium text-foreground underline underline-offset-4">
            CV page
          </Link>
          .
        </p>
      </div>

      <Button variant="outline" size="lg" disabled={busy} aria-busy={busy} onClick={() => void download()}>
        {busy ? "Preparing…" : "Download my data"}
      </Button>

      {message && (
        <p role={message.error ? "alert" : "status"} className={message.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {message.text}
        </p>
      )}
    </div>
  );
}

function DeleteAccount() {
  const [password, setPassword] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!password || !understood || busy) {
      return;
    }
    setBusy(true);
    setError(null);

    const result = await deleteAccount(password);

    if (result.ok) {
      setPassword("");
      // Other open tabs sign out too. Full navigation drops all page state.
      announceSignedOut();
      window.location.replace("/login?deleted=1");
      return;
    }

    setBusy(false);
    if (result.kind === "unauthenticated") {
      window.location.replace("/login");
      return;
    }
    setError(result.message);
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className={`${card} border-destructive/40`}>
      <div className="space-y-2">
        <h3 className="text-lg font-semibold text-destructive">Delete account</h3>
        <p className="text-sm leading-6 text-muted-foreground">This deletes, right away and for good:</p>
        <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-muted-foreground">
          <li>your account, so you can no longer sign in;</li>
          <li>all applications, steps, notes, history, and templates;</li>
          <li>your CV file and CV builder content.</li>
        </ul>
        <p className="text-sm leading-6 text-muted-foreground">
          You will be signed out on every device. Copies inside our encrypted backups are deleted
          automatically within 30 days. Download your data first if you want to keep it.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="delete-password">Your password</Label>
        <Input
          id="delete-password"
          type="password"
          autoComplete="current-password"
          maxLength={100}
          value={password}
          disabled={busy}
          onChange={(event) => {
            setPassword(event.target.value);
            setError(null);
          }}
          className={getInputClassName(!!error)}
        />
      </div>

      <label className="flex items-start gap-3 text-sm leading-6 text-muted-foreground">
        <input
          type="checkbox"
          checked={understood}
          disabled={busy}
          onChange={(event) => setUnderstood(event.target.checked)}
          className="mt-1 size-4 shrink-0 accent-destructive"
        />
        I understand that my account and data cannot be brought back.
      </label>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button
        type="submit"
        variant="destructive"
        size="lg"
        disabled={!password || !understood || busy}
        aria-busy={busy}
      >
        {busy ? "Deleting…" : "Delete my account"}
      </Button>
    </form>
  );
}
