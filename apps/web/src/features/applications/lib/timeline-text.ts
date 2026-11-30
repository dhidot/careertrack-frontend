import { statusLabels, stepStateLabels, type TimelineEntry } from "../types";

/** One-line description of a timeline event (detail history, dashboard activity). */
export function describeEvent(entry: Pick<TimelineEntry, "type" | "fromStatus" | "toStatus" | "stepName" | "fromStepState" | "toStepState">): string {
  switch (entry.type) {
    case "CREATED":
      return entry.toStatus ? `Added as ${statusLabels[entry.toStatus]}` : "Added";
    case "UPDATED":
      return "Details edited";
    case "STATUS_CHANGED":
      return entry.fromStatus && entry.toStatus
        ? `Status: ${statusLabels[entry.fromStatus]} → ${statusLabels[entry.toStatus]}`
        : "Status changed";
    case "ARCHIVED":
      return "Archived";
    case "UNARCHIVED":
      return "Restored from archive";
    case "STEP_ADDED":
      return `Step added: ${entry.stepName ?? "step"}`;
    case "STEP_UPDATED":
      return `Step edited: ${entry.stepName ?? "step"}`;
    case "STEP_STATE_CHANGED":
      return entry.fromStepState && entry.toStepState
        ? `${entry.stepName ?? "Step"}: ${stepStateLabels[entry.fromStepState]} → ${stepStateLabels[entry.toStepState]}`
        : `${entry.stepName ?? "Step"} progress changed`;
    case "STEP_REMOVED":
      return `Step removed: ${entry.stepName ?? "step"}`;
    case "STEPS_REORDERED":
      return "Steps reordered";
  }
}

/** "3 hours ago", "yesterday", "in 2 days" in the browser's language. */
export function timeFromNow(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (abs < 60) return format.format(0, "second");
  if (abs < 3600) return format.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return format.format(Math.round(seconds / 3600), "hour");
  if (abs < 86400 * 30) return format.format(Math.round(seconds / 86400), "day");
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
