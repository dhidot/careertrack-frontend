"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import {
  INVALID_RESET_LINK,
  RESET_TOKEN_PATTERN,
  resetPasswordFormSchema,
  type ResetPasswordFormValues,
} from "../schemas/password-reset-schema";
import {
  FieldError,
  getInputClassName,
  getResponseMessage,
} from "./form-fields";

type LinkState = "reading" | "ready" | "invalid";

const toggleClassName =
  "absolute inset-y-0 right-3 flex items-center justify-center text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50";

export function ResetPasswordForm() {
  const router = useRouter();

  // The token is kept in memory only, never in the URL or in storage.
  const [token, setToken] = useState<string | null>(null);
  const [linkState, setLinkState] = useState<LinkState>("reading");
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  // Read the token from "#token=..." once, then remove it from the address bar
  // so it is not kept in history or shown on screen.
  useEffect(() => {
    const fragment = window.location.hash.replace(/^#/, "");
    // In development React runs this twice. The second run finds the
    // address bar already clean, so it must not overwrite the token.
    if (!fragment) {
      queueMicrotask(() => setLinkState((current) => (current === "reading" ? "invalid" : current)));
      return;
    }

    const found = new URLSearchParams(fragment).get("token");
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search
    );

    queueMicrotask(() => {
      if (found && RESET_TOKEN_PATTERN.test(found)) {
        setToken(found);
        setLinkState("ready");
      } else {
        setLinkState("invalid");
      }
    });
  }, []);

  async function onSubmit(values: ResetPasswordFormValues) {
    setServerError(null);

    try {
      const response = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: values.newPassword }),
        cache: "no-store",
      });

      if (response.ok) {
        setToken(null);
        reset();
        router.replace("/login?reset=1");
        return;
      }

      const message = getResponseMessage(await response.json().catch(() => null));

      if (message === INVALID_RESET_LINK) {
        setToken(null);
        setLinkState("invalid");
        return;
      }

      setServerError(message ?? "Something went wrong. Please try again.");
    } catch {
      setServerError("Unable to connect to the server. Please try again.");
    }
  }

  if (linkState === "reading") {
    return <p className="text-sm text-muted-foreground">Checking your link...</p>;
  }

  if (linkState === "invalid") {
    return (
      <section aria-label="Reset link unavailable" className="space-y-6">
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-4">
          <p className="text-sm font-semibold text-foreground">This link can&apos;t be used</p>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            Reset links work for 30 minutes and only once. Asking for a new
            link also turns off the older ones. Please ask for a new link.
          </p>
        </div>

        <Link
          href="/forgot-password"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Get a new link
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
        <Label htmlFor="newPassword">New password</Label>

        <div className="relative">
          <Input
            id="newPassword"
            type={showPassword ? "text" : "password"}
            placeholder="Create a new password"
            autoComplete="new-password"
            maxLength={100}
            disabled={isSubmitting}
            className={`${getInputClassName(!!errors.newPassword)} pr-16`}
            aria-invalid={!!errors.newPassword}
            aria-describedby={
              errors.newPassword ? "newPassword-hint newPassword-error" : "newPassword-hint"
            }
            {...register("newPassword")}
          />

          <button
            type="button"
            onClick={() => setShowPassword((previous) => !previous)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            disabled={isSubmitting}
            className={toggleClassName}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        <p id="newPassword-hint" className="text-xs leading-relaxed text-muted-foreground">
          Use 8–100 characters with uppercase, lowercase, and a number.
        </p>

        <FieldError id="newPassword-error" message={errors.newPassword?.message} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Confirm new password</Label>

        <Input
          id="confirmPassword"
          type={showPassword ? "text" : "password"}
          placeholder="Repeat your new password"
          autoComplete="new-password"
          disabled={isSubmitting}
          className={getInputClassName(!!errors.confirmPassword)}
          aria-invalid={!!errors.confirmPassword}
          aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
          {...register("confirmPassword")}
        />

        <FieldError id="confirmPassword-error" message={errors.confirmPassword?.message} />
      </div>

      <Button
        type="submit"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="mt-7 h-12 w-full rounded-lg text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Saving..." : "Save new password"}
      </Button>

      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm leading-relaxed text-destructive"
        >
          {serverError}
        </div>
      )}

      <p className="text-xs leading-6 text-muted-foreground">
        After you save, you will be signed out on every device.
      </p>
    </form>
  );
}
