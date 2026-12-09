import { statusTone } from "../lib/status-tone";
import type { ApplicationStatus } from "../types";

/** A small square with the company's first letter, tinted by status. */
export function CompanyMark({ name, status }: { name: string; status: ApplicationStatus }) {
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      className={`flex size-10 shrink-0 items-center justify-center rounded-xl border text-sm font-semibold ${statusTone[status].soft}`}
    >
      {letter}
    </span>
  );
}
