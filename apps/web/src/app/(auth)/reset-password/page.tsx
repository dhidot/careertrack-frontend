import type { Metadata } from "next";

import { AuthEyebrow } from "@/features/auth/components/auth-eyebrow";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = {
  title: "Reset Password | CareerTrack",
  description: "Create a new password for your CareerTrack account.",
  robots: { index: false, follow: false },
  // The link carries a token: never pass this page's address to other sites.
  referrer: "no-referrer",
};

export default function ResetPasswordPage() {
  return (
    <div className="w-full">
      <div className="mb-9 space-y-3">
        <AuthEyebrow>ACCOUNT RECOVERY</AuthEyebrow>

        <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          Create a new password
        </h1>

        <p className="max-w-md text-sm leading-7 text-muted-foreground">
          Choose a password you don&apos;t use anywhere else.
        </p>
      </div>

      <ResetPasswordForm />
    </div>
  );
}
