"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import {
  FORGOT_PASSWORD_SENT,
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from "../schemas/password-reset-schema";
import {
  FieldError,
  getInputClassName,
  getResponseMessage,
} from "./form-fields";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordValues) {
    setServerError(null);

    try {
      const response = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        cache: "no-store",
      });

      if (response.ok) {
        setSent(true);
        return;
      }

      const body: unknown = await response.json().catch(() => null);
      setServerError(getResponseMessage(body) ?? "Something went wrong. Please try again.");
    } catch {
      setServerError("Unable to connect to the server. Please try again.");
    }
  }

  if (sent) {
    return (
      <section aria-label="Reset link sent" className="space-y-6">
        <div role="status" className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-4">
          <p className="text-sm font-semibold text-foreground">Check your email</p>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            {FORGOT_PASSWORD_SENT} The link works for 30 minutes. If you
            don&apos;t see it, check your Spam folder.
          </p>
        </div>

        <Link
          href="/login"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-border px-6 text-sm font-medium transition-colors hover:bg-secondary"
        >
          Back to sign in
        </Link>
      </section>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      onChange={() => setServerError(null)}
      noValidate
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="email">Email address</Label>

        <Input
          id="email"
          type="email"
          placeholder="name@example.com"
          autoComplete="email"
          disabled={isSubmitting}
          className={getInputClassName(!!errors.email)}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />

        <FieldError id="email-error" message={errors.email?.message} />
      </div>

      <Button
        type="submit"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="mt-7 h-12 w-full rounded-lg text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Sending..." : "Send reset link"}
      </Button>

      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm leading-relaxed text-destructive"
        >
          {serverError}
        </div>
      )}

      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
