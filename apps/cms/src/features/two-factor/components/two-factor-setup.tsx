"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";

import { Button } from "@careertrack/ui/components/button";

import { goTo } from "@/features/auth/lib/session-client";

import { postTwoFactor } from "../lib/client";
import { recoveryCodesSchema, setupSchema, type Setup } from "../lib/types";
import { CodeForm } from "./code-form";

export function TwoFactorSetup() {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    const reply = await postTwoFactor("setup");
    const parsed = reply.ok ? setupSchema.safeParse(reply.data) : null;
    if (parsed?.success) setSetup(parsed.data);
    else setError(reply.ok ? "Gagal. Coba lagi." : reply.message);
    setBusy(false);
  }

  if (codes) {
    return (
      <div className="space-y-4">
        <h2 className="font-semibold">Simpan 8 kode cadangan ini</h2>
        <p className="text-sm text-muted-foreground">
          Pakai salah satu kalau HP-mu hilang. Setiap kode hanya bisa dipakai sekali, dan kode ini
          tidak akan ditampilkan lagi. Simpan di password manager.
        </p>
        <ul className="grid gap-2 rounded-xl border border-border bg-muted/50 p-4 font-mono text-sm sm:grid-cols-2">
          {codes.map((code) => (
            <li key={code}>{code.match(/.{1,4}/g)?.join("-")}</li>
          ))}
        </ul>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() =>
            navigator.clipboard.writeText(codes.join("\n")).then(
              () => setCopied(true),
              () => setCopied(false)
            )
          }
        >
          {copied ? "Tersalin" : "Salin semua"}
        </Button>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
          Kode cadangan sudah saya simpan
        </label>
        <Button type="button" disabled={!saved} onClick={() => goTo("/")} className="h-12 w-full font-semibold">
          Selesai
        </Button>
      </div>
    );
  }

  if (setup) {
    return (
      <div className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-semibold">1. Pindai dengan HP</h2>
          <p className="text-sm text-muted-foreground">
            Buka Google Authenticator atau aplikasi sejenis, lalu pindai gambar ini.
          </p>
        </div>
        <div className="mx-auto w-fit rounded-xl bg-white p-4">
          <QRCodeSVG value={setup.uri} size={192} title="Kode QR untuk aplikasi di HP" />
        </div>
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer">Tidak bisa memindai?</summary>
          <p className="mt-2">Ketik kunci ini di aplikasi:</p>
          <p className="mt-1 font-mono break-all text-foreground">{setup.secret.match(/.{1,4}/g)?.join(" ")}</p>
        </details>
        <h2 className="font-semibold">2. Masukkan kode dari HP</h2>
        <CodeForm
          action="confirm"
          button="Pasang"
          onDone={(data) => {
            const parsed = recoveryCodesSchema.safeParse(data);
            if (parsed.success) setCodes(parsed.data);
            else goTo("/");
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Setelah dipasang, login admin butuh password dan kode 6 angka dari HP-mu.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="button" disabled={busy} onClick={start} className="h-12 w-full font-semibold">
        {busy ? "Menyiapkan..." : "Mulai pasang"}
      </Button>
    </div>
  );
}
