"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@careertrack/ui/components/button";
import { Label } from "@careertrack/ui/components/label";

import { goTo, recoverSession } from "@/features/auth/lib/session-client";

import { REASON_MAX, type Action, type User } from "../lib/types";

const TEXT: Record<Action, { button: string; explain: string; done: string }> = {
  suspend: {
    button: "Blokir user",
    explain: "User langsung keluar dari semua perangkat dan tidak bisa login lagi.",
    done: "User sudah diblokir.",
  },
  reactivate: {
    button: "Aktifkan lagi",
    explain: "User bisa login lagi. Login lamanya tetap tidak berlaku.",
    done: "User sudah aktif lagi.",
  },
  "revoke-sessions": {
    button: "Keluarkan dari semua perangkat",
    explain: "User harus login lagi. Akunnya tetap aktif.",
    done: "User sudah dikeluarkan dari semua perangkat.",
  },
};

function actionsFor(user: User): Action[] {
  if (user.role === "ADMIN") return [];
  if (user.status === "ACTIVE") return ["suspend", "revoke-sessions"];
  return user.status === "SUSPENDED" && user.emailVerified ? ["reactivate"] : [];
}

function post(userId: string, action: Action, reason: string) {
  return fetch(`/api/v1/users/${userId}/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    body: JSON.stringify({ reason }),
  });
}

export function UserActions({ user }: { user: User }) {
  const router = useRouter();
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const available = actionsFor(user);

  function choose(next: Action | null) {
    setAction(next);
    setError(null);
    setDone(null);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action) return;
    const reason = String(new FormData(event.currentTarget).get("reason")).trim();
    if (!reason && action !== "revoke-sessions") {
      setError("Isi alasannya dulu.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      let response = await post(user.id, action, reason);
      if (response.status === 401) {
        // Rejected before anything changed, so one retry is safe.
        const session = await recoverSession();
        if (session === "unauthenticated") {
          goTo("/login");
          return;
        }
        if (session === "ok") response = await post(user.id, action, reason);
      }
      if (response.status === 200) {
        setDone(TEXT[action].done);
        setAction(null);
        router.refresh();
      } else {
        const body = await response.json().catch(() => null);
        setError(typeof body?.message === "string" ? body.message : "Gagal. Coba lagi.");
      }
    } catch {
      setError("Koneksi terputus. Muat ulang halaman sebelum mencoba lagi.");
    }
    setBusy(false);
  }

  return (
    <section className="space-y-4" aria-label="Tindakan">
      {done && (
        <p role="status" className="rounded-lg border border-primary/50 bg-accent px-4 py-3 text-sm">
          {done}
        </p>
      )}

      {!action && available.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {available.map((value) => (
            <Button
              key={value}
              type="button"
              size="lg"
              variant={value === "suspend" ? "destructive" : "outline"}
              onClick={() => choose(value)}
            >
              {TEXT[value].button}
            </Button>
          ))}
        </div>
      )}
      {!action && available.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {user.role === "ADMIN"
            ? "Akun admin tidak bisa diubah dari sini."
            : "Tidak ada tindakan sampai user memverifikasi emailnya."}
        </p>
      )}

      {action && (
        <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="space-y-1">
            <h2 className="font-semibold">
              {TEXT[action].button}: {user.username}
            </h2>
            <p className="text-sm text-muted-foreground">{TEXT[action].explain}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reason">
              Alasan{action === "revoke-sessions" ? " (boleh kosong)" : ""}
            </Label>
            <textarea
              id="reason"
              name="reason"
              rows={3}
              maxLength={REASON_MAX}
              autoFocus
              disabled={busy}
              className="w-full rounded-lg border border-input bg-muted/50 px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg" disabled={busy} variant={action === "suspend" ? "destructive" : "default"}>
              {busy ? "Menyimpan..." : `Ya, ${TEXT[action].button.toLowerCase()}`}
            </Button>
            <Button type="button" size="lg" variant="outline" disabled={busy} onClick={() => choose(null)}>
              Batal
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
