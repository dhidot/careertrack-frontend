import type { ApplicationStatus } from "../types";

/**
 * Colour classes for each application status, in one place.
 * Full class names are written out so Tailwind can find them.
 */
export const statusTone: Record<
  ApplicationStatus,
  { dot: string; text: string; soft: string; bar: string; edge: string }
> = {
  WISHLIST: {
    dot: "bg-status-wishlist",
    text: "text-status-wishlist",
    soft: "border-status-wishlist/25 bg-status-wishlist/10 text-status-wishlist",
    bar: "bg-status-wishlist",
    edge: "before:bg-status-wishlist",
  },
  APPLIED: {
    dot: "bg-status-applied",
    text: "text-status-applied",
    soft: "border-status-applied/25 bg-status-applied/10 text-status-applied",
    bar: "bg-status-applied",
    edge: "before:bg-status-applied",
  },
  IN_PROCESS: {
    dot: "bg-status-in-process",
    text: "text-status-in-process",
    soft: "border-status-in-process/25 bg-status-in-process/10 text-status-in-process",
    bar: "bg-status-in-process",
    edge: "before:bg-status-in-process",
  },
  OFFER: {
    dot: "bg-status-offer",
    text: "text-status-offer",
    soft: "border-status-offer/30 bg-status-offer/10 text-status-offer",
    bar: "bg-status-offer",
    edge: "before:bg-status-offer",
  },
  ACCEPTED: {
    dot: "bg-status-accepted",
    text: "text-status-accepted",
    soft: "border-status-accepted/30 bg-status-accepted/10 text-status-accepted",
    bar: "bg-status-accepted",
    edge: "before:bg-status-accepted",
  },
  REJECTED: {
    dot: "bg-status-rejected",
    text: "text-status-rejected",
    soft: "border-status-rejected/25 bg-status-rejected/10 text-status-rejected",
    bar: "bg-status-rejected",
    edge: "before:bg-status-rejected",
  },
  WITHDRAWN: {
    dot: "bg-status-withdrawn",
    text: "text-status-withdrawn",
    soft: "border-status-withdrawn/25 bg-status-withdrawn/10 text-status-withdrawn",
    bar: "bg-status-withdrawn",
    edge: "before:bg-status-withdrawn",
  },
};

/** Dot colour for a history entry: the new status, if the entry changed it. */
export function eventDot(event: { toStatus?: ApplicationStatus | null }): string {
  return event.toStatus ? statusTone[event.toStatus].dot : "bg-muted-foreground/50";
}
