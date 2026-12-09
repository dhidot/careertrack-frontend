import { stepProgress, type StepMark } from "../lib/step-progress";
import type { Step } from "../types";

const dot: Record<StepMark, string> = {
  passed: "bg-step-passed text-card",
  current: "bg-step-current text-card ring-4 ring-step-current/25",
  failed: "bg-step-failed text-card",
  skipped: "border-2 border-dashed border-muted-foreground/50 text-muted-foreground",
  upcoming: "border-2 border-border bg-card text-muted-foreground",
};

const icon: Record<StepMark, string> = {
  passed: "✓",
  current: "●",
  failed: "✕",
  skipped: "–",
  upcoming: "",
};

const markLabel: Record<StepMark, string> = {
  passed: "passed",
  current: "current step",
  failed: "failed",
  skipped: "skipped",
  upcoming: "not started",
};

function formatSchedule(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleString(undefined, { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/**
 * "Where am I now" for an application, like parcel tracking: blue for the
 * current step, green for passed, red for failed. Colour is never the only
 * signal: every step also has an icon and a screen-reader label.
 */
export function StepTracker({ steps }: { steps: Step[] }) {
  const progress = stepProgress(steps);

  if (progress.kind === "empty") {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-4 text-sm text-muted-foreground">
        Add the steps of this hiring process below to track where you are.
      </div>
    );
  }

  let headline: string;
  let detail: string | null = null;
  let tone = "text-step-current";

  switch (progress.kind) {
    case "active":
      headline = `Step ${progress.index + 1} of ${progress.total} · ${progress.current.name}`;
      detail = formatSchedule(progress.current.scheduledAt);
      break;
    case "next":
      headline = `Next: ${progress.current.name} (step ${progress.index + 1} of ${progress.total})`;
      detail = formatSchedule(progress.current.scheduledAt);
      break;
    case "stopped":
      headline = `Stopped at ${progress.failed.name} (step ${progress.index + 1} of ${progress.total})`;
      tone = "text-step-failed";
      break;
    case "complete":
      headline = `All steps done (${progress.total}/${progress.total})`;
      tone = "text-step-passed";
      break;
  }

  const done = progress.kind === "complete" ? progress.total : progress.done;
  const percent = Math.round((done / progress.total) * 100);

  return (
    <section aria-label="Current progress" className="rounded-2xl border border-border bg-card surface p-5 sm:p-6">
      <p className={`text-base font-semibold ${tone}`} data-testid="tracker-headline">
        {headline}
      </p>
      {detail && <p className="mt-1 text-sm text-muted-foreground">{detail}</p>}

      {/* Compact summary on narrow screens. */}
      <div className="mt-4 sm:hidden">
        <div
          role="progressbar"
          aria-label="Steps done"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={done}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-step-passed" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {done} of {progress.total} steps done
        </p>
      </div>

      {/* Full stepper from the sm breakpoint; scrolls sideways if long. */}
      <ol className="mt-5 hidden overflow-x-auto pb-1 sm:flex">
        {steps.map((step, i) => {
          const mark = progress.marks[i];
          const isDone = (m: StepMark | undefined) => m === "passed" || m === "skipped";
          const lineDone = isDone(mark);
          const lineBeforeDone = isDone(progress.marks[i - 1]);
          return (
            <li key={step.id} className="flex min-w-24 flex-1 flex-col items-center" data-mark={mark}>
              <div className="flex w-full items-center">
                <span className={`h-0.5 flex-1 ${i === 0 ? "invisible" : lineBeforeDone ? "bg-step-passed" : "bg-border"}`} />
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${dot[mark]}`}
                  aria-hidden="true"
                >
                  {icon[mark]}
                </span>
                <span
                  className={`h-0.5 flex-1 ${i === steps.length - 1 ? "invisible" : lineDone ? "bg-step-passed" : "bg-border"}`}
                />
              </div>
              <span
                className={`mt-2 line-clamp-2 px-1 text-center text-xs ${
                  mark === "current" ? "font-semibold text-step-current" : mark === "failed" ? "font-semibold text-step-failed" : "text-muted-foreground"
                }`}
              >
                {step.name}
                <span className="sr-only"> ({markLabel[mark]})</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
