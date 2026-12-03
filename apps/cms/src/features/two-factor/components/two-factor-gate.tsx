"use client";

import { Card, CardContent } from "@careertrack/ui/components/card";

import { AdminBrand } from "@/features/auth/components/admin-brand";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { reloadPage } from "@/features/auth/lib/session-client";

import { CodeForm } from "./code-form";
import { TwoFactorSetup } from "./two-factor-setup";

/** Shown instead of the page until the second login step is done. */
export function TwoFactorGate({ enrolled }: { enrolled: boolean }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-muted/40 p-6">
      <AdminBrand />
      <Card className="w-full max-w-md">
        <CardContent className="space-y-6 py-4">
          <h1 className="text-xl font-semibold">
            {enrolled ? "Masukkan kode login" : "Pasang login dua langkah"}
          </h1>
          {enrolled ? (
            <CodeForm action="verify" button="Lanjut" onDone={reloadPage} />
          ) : (
            <TwoFactorSetup />
          )}
        </CardContent>
      </Card>
      <SignOutButton />
    </main>
  );
}
