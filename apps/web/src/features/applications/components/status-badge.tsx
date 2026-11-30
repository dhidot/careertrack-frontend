import { statusLabels, type ApplicationStatus } from "../types";

const tone: Record<ApplicationStatus, string> = {
  WISHLIST: "border-border bg-muted text-muted-foreground",
  APPLIED: "border-border bg-secondary text-secondary-foreground",
  IN_PROCESS: "border-primary/40 bg-accent text-accent-foreground",
  OFFER: "border-primary/60 bg-primary/20 text-foreground",
  ACCEPTED: "border-primary bg-primary text-primary-foreground",
  REJECTED: "border-destructive/30 bg-destructive/10 text-destructive",
  WITHDRAWN: "border-border bg-muted text-muted-foreground line-through",
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone[status]}`}
    >
      {statusLabels[status]}
    </span>
  );
}
