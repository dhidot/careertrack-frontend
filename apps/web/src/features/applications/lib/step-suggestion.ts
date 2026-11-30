import type { ApplicationStatus, StepState } from "../types";

const ACTIVE_BEFORE_PROCESS: ApplicationStatus[] = ["WISHLIST", "APPLIED"];
const STILL_OPEN: ApplicationStatus[] = ["WISHLIST", "APPLIED", "IN_PROCESS"];

/**
 * Steps never change the main status by themselves. After a step's state
 * changes, this suggests a status the user can apply with one click.
 *
 * - A failed step on an open application → "Rejected?"
 * - A step started or passed before the process began → "In process?"
 */
export function suggestStatus(
  newState: StepState,
  currentStatus: ApplicationStatus
): ApplicationStatus | null {
  if (newState === "FAILED" && STILL_OPEN.includes(currentStatus)) {
    return "REJECTED";
  }
  if ((newState === "IN_PROGRESS" || newState === "PASSED") && ACTIVE_BEFORE_PROCESS.includes(currentStatus)) {
    return "IN_PROCESS";
  }
  return null;
}

/** "2026-12-03T02:00:00Z" → "2026-12-03T09:00" in the browser's timezone (for datetime-local). */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** datetime-local value (browser timezone) → ISO instant, or null when empty. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
