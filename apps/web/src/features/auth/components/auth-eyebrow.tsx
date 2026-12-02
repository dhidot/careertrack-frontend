import type { ReactNode } from "react";

/** Small pill label above an auth page heading, matching the landing hero. */
export function AuthEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="inline-flex items-center gap-2.5 rounded-full border border-border bg-secondary/80 px-4 py-2 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground">
      <span aria-hidden="true" className="relative flex size-2">
        <span className="absolute inline-flex size-full rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-primary" />
      </span>
      {children}
    </p>
  );
}
