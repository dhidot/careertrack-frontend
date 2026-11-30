import type { StepProgressSummary } from "../types";

/**
 * One-line step summary for list rows and board cards, coloured like the
 * tracker: blue = current/next, red = stopped at a failed step, green = all
 * done. The text always says the same thing, so colour is not the only signal.
 */
export function ProgressChip({ progress }: { progress: StepProgressSummary | null | undefined }) {
  if (!progress) return null;

  const count = `${progress.done}/${progress.total}`;
  let text: string;
  let dot: string;
  let tone = "text-muted-foreground";

  switch (progress.kind) {
    case "ACTIVE":
      text = `${progress.stepName} · ${count}`;
      dot = "bg-step-current";
      break;
    case "NEXT":
      text = `Next: ${progress.stepName} · ${count}`;
      dot = "bg-step-current";
      break;
    case "STOPPED":
      text = `Stopped at ${progress.stepName}`;
      dot = "bg-step-failed";
      tone = "text-step-failed";
      break;
    case "COMPLETE":
      text = `All steps done · ${count}`;
      dot = "bg-step-passed";
      break;
  }

  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 text-xs ${tone}`} data-progress={progress.kind}>
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      <span className="truncate">{text}</span>
    </span>
  );
}
