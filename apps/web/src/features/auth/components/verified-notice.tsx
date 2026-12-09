"use client";

import { useSearchParams } from "next/navigation";

// Success notices shown above the sign-in form after
// email verification (?verified=1), a password reset (?reset=1),
// or account deletion (?deleted=1).
const NOTICES = {
  verified: {
    title: "Email verified successfully!",
    text: "Your CareerTrack account is now active. Sign in to continue your journey.",
  },
  deleted: {
    title: "Your account has been deleted",
    text: "Your account and all its data were removed. Thank you for using CareerTrack.",
  },
  reset: {
    title: "Your password has been changed",
    text: "You were signed out on every device. Sign in with your new password.",
  },
} as const;

export function VerifiedNotice() {
  const searchParams = useSearchParams();

  const notice =
    searchParams.get("verified") === "1"
      ? NOTICES.verified
      : searchParams.get("reset") === "1"
        ? NOTICES.reset
        : searchParams.get("deleted") === "1"
          ? NOTICES.deleted
          : null;

  if (!notice) {
    return null;
  }

  return (
    <div
      role="status"
      className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-lg font-semibold text-primary"
        >
          ✓
        </span>

        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">
            {notice.title}
          </p>

          <p className="text-xs leading-6 text-muted-foreground">
            {notice.text}
          </p>
        </div>
      </div>
    </div>
  );
}
