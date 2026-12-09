import type { Metadata } from "next";

import { AuthEyebrow } from "@/features/auth/components/auth-eyebrow";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot Password | CareerTrack",
  description: "Get a link to reset your CareerTrack password.",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <div className="w-full">
      <div className="mb-9 space-y-3">
        <AuthEyebrow>ACCOUNT RECOVERY</AuthEyebrow>

        <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          Forgot your password?
        </h1>

        <p className="max-w-md text-sm leading-7 text-muted-foreground">
          Enter the email you signed up with. We&apos;ll send you a link to
          create a new password.
        </p>
      </div>

      <ForgotPasswordForm />
    </div>
  );
}
