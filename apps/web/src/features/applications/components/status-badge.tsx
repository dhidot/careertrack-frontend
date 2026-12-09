import { statusTone } from "../lib/status-tone";
import { statusLabels, type ApplicationStatus } from "../types";

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const tone = statusTone[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone.soft} ${
        status === "WITHDRAWN" ? "line-through" : ""
      }`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${tone.dot}`} />
      {statusLabels[status]}
    </span>
  );
}
