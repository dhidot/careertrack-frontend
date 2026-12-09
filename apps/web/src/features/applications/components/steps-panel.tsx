"use client";

import { useEffect, useState } from "react";

import { Button } from "@careertrack/ui/components/button";

import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import {
  addStep,
  applyTemplate,
  listSteps,
  removeStep,
  reorderSteps,
  updateStep,
  type CareerResult,
} from "../lib/career-client";
import { suggestStatus, toLocalInput } from "../lib/step-suggestion";
import { useRefetchOnFocus } from "../lib/use-refetch-on-focus";
import {
  MAX_STEPS,
  STEP_STATES,
  statusLabels,
  stepStateLabels,
  type ApplicationStatus,
  type Step,
  type StepState,
} from "../types";
import { selectClassName } from "./application-form";
import { TemplateTools } from "./template-tools";
import { StepForm, emptyStepForm, toStepInput, type StepFormValues } from "./step-form";

type Props = {
  applicationId: string;
  status: ApplicationStatus;
  /** Called after any successful step change (e.g. to refresh the history). */
  onActivity: () => void;
  /** Applies a suggested main status; resolves true on success. */
  onApplyStatus: (status: ApplicationStatus) => Promise<boolean>;
  /** Receives the current steps whenever they load or change (for the tracker). */
  onStepsChange?: (steps: Step[]) => void;
};

type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; steps: Step[] };

type Suggestion = { stepName: string; stepState: StepState; status: ApplicationStatus };

/** Same colours as the tracker: blue = in progress, green = passed, red = failed. */
const stateTone: Record<StepState, string> = {
  PENDING: "border-2 border-border",
  IN_PROGRESS: "bg-step-current",
  PASSED: "bg-step-passed",
  FAILED: "bg-step-failed",
  SKIPPED: "border-2 border-dashed border-muted-foreground/50",
};

function formatSchedule(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function isHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function toFormValues(step: Step): StepFormValues {
  return {
    name: step.name,
    state: step.state,
    scheduledAt: toLocalInput(step.scheduledAt),
    location: step.location ?? "",
    note: step.note ?? "",
  };
}

export function StepsPanel({ applicationId, status, onActivity, onApplyStatus, onStepsChange }: Props) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ message: string; reload: boolean } | null>(null);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);

  const reload = () => {
    setNotice(null);
    setEditingId(null);
    setConfirmDeleteId(null);
    setReloadKey((k) => k + 1);
  };

  // Coming back to the tab (e.g. after updating a step on the phone) loads
  // the latest steps, unless a step form is open.
  useRefetchOnFocus(() => setReloadKey((k) => k + 1), adding || editingId !== null);

  useEffect(() => {
    let active = true;
    void listSteps(applicationId).then((result) => {
      if (!active) return;
      if (result.ok) {
        setState({ kind: "ready", steps: result.data });
        onStepsChange?.(result.data);
      }
      else if (result.kind === "unauthenticated") navigateToLogin();
      else setState({ kind: "error", message: result.message });
    });
    return () => {
      active = false;
    };
    // onStepsChange is a notification callback; refetching when its identity
    // changes would loop with an inline arrow in the parent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicationId, reloadKey]);

  const steps = state.kind === "ready" ? state.steps : [];

  /** Runs a change; on success updates the list, otherwise explains why. */
  async function run<T>(action: () => Promise<CareerResult<T>>, apply: (data: T) => Step[]): Promise<boolean> {
    setBusy(true);
    setNotice(null);
    const result = await action();
    setBusy(false);

    if (result.ok) {
      const next = apply(result.data);
      setState({ kind: "ready", steps: next });
      onStepsChange?.(next);
      onActivity();
      return true;
    }
    if (result.kind === "unauthenticated") {
      navigateToLogin();
    } else {
      const stale = result.kind === "conflict" || result.kind === "step-not-found";
      setNotice({
        message: stale ? "These steps were changed elsewhere. Reload to see the latest." : result.message,
        reload: stale,
      });
    }
    return false;
  }

  const replace = (updated: Step) => steps.map((s) => (s.id === updated.id ? updated : s));

  async function changeState(step: Step, newState: StepState) {
    const ok = await run(
      () =>
        updateStep(applicationId, step.id, step.version, {
          name: step.name,
          state: newState,
          scheduledAt: step.scheduledAt ?? null,
          location: step.location ?? null,
          note: step.note ?? null,
        }),
      replace
    );
    if (ok) {
      const next = suggestStatus(newState, status);
      setSuggestion(next ? { stepName: step.name, stepState: newState, status: next } : null);
    }
  }

  async function move(index: number, delta: -1 | 1) {
    const ids = steps.map((s) => s.id);
    const target = index + delta;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await run(() => reorderSteps(applicationId, ids), (data) => data);
  }

  return (
    <div className="rounded-2xl border border-border bg-card surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">Steps</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Your own stages for this application, e.g. psychotest, interviews, medical check-up.
          </p>
        </div>
        {!adding && state.kind === "ready" && steps.length < MAX_STEPS && (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => {
              setAdding(true);
              setEditingId(null);
            }}
          >
            Add step
          </Button>
        )}
      </div>

      {suggestion && (
        <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-accent px-4 py-3 text-sm">
          <p>
            {suggestion.stepName} is now {stepStateLabels[suggestion.stepState].toLowerCase()}. Mark this application as{" "}
            <strong>{statusLabels[suggestion.status]}</strong>?
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={busy}
              onClick={async () => {
                if (await onApplyStatus(suggestion.status)) setSuggestion(null);
              }}
            >
              Mark as {statusLabels[suggestion.status]}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSuggestion(null)}>
              Not now
            </Button>
          </div>
        </div>
      )}

      {notice && (
        <div role="alert" className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p>{notice.message}</p>
          {notice.reload && (
            <Button variant="outline" size="sm" className="mt-2" onClick={reload}>
              Reload steps
            </Button>
          )}
        </div>
      )}

      {state.kind === "loading" && <div aria-busy="true" className="mt-4 h-20 animate-pulse rounded-xl bg-muted" />}

      {state.kind === "error" && (
        <div role="alert" className="mt-4 text-sm text-destructive">
          <p>{state.message}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {state.kind === "ready" && steps.length === 0 && !adding && (
        <p className="mt-4 text-sm text-muted-foreground">No steps yet. Add the stages this company told you about.</p>
      )}

      {steps.length > 0 && (
        <ol className="mt-4 space-y-2">
          {steps.map((step, index) => {
            const schedule = formatSchedule(step.scheduledAt);
            return (
              <li key={step.id} className="rounded-xl border border-border p-3 sm:p-4">
                {editingId === step.id ? (
                  <StepForm
                    initialValues={toFormValues(step)}
                    submitLabel="Save step"
                    submitting={busy}
                    onCancel={() => setEditingId(null)}
                    onSubmit={async (values) => {
                      const input = toStepInput(values);
                      const ok = await run(() => updateStep(applicationId, step.id, step.version, input), replace);
                      if (ok) {
                        setEditingId(null);
                        if (input.state !== step.state) {
                          const next = suggestStatus(input.state, status);
                          setSuggestion(next ? { stepName: input.name, stepState: input.state, status: next } : null);
                        }
                      }
                    }}
                  />
                ) : (
                  <div className="flex flex-wrap items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${stateTone[step.state]}`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`font-medium break-words ${step.state === "SKIPPED" ? "text-muted-foreground line-through" : ""}`}>
                        <span className="mr-1.5 text-muted-foreground tabular-nums">{index + 1}.</span>
                        {step.name}
                      </p>
                      {(schedule || step.location) && (
                        <p className="mt-0.5 text-sm break-all text-muted-foreground">
                          {schedule}
                          {schedule && step.location ? " · " : ""}
                          {isHttpUrl(step.location) ? (
                            <a
                              href={step.location}
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                              className="text-primary underline-offset-4 hover:underline"
                            >
                              {step.location}
                            </a>
                          ) : (
                            step.location
                          )}
                        </p>
                      )}
                      {step.note && <p className="mt-1 text-sm whitespace-pre-line break-words">{step.note}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <label className="sr-only" htmlFor={`step-state-${step.id}`}>
                        Progress of {step.name}
                      </label>
                      <select
                        id={`step-state-${step.id}`}
                        value={step.state}
                        disabled={busy}
                        onChange={(event) => void changeState(step, event.target.value as StepState)}
                        className={`${selectClassName} w-36`}
                      >
                        {STEP_STATES.map((s) => (
                          <option key={s} value={s}>
                            {stepStateLabels[s]}
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Move ${step.name} up`}
                        disabled={busy || index === 0}
                        onClick={() => void move(index, -1)}
                      >
                        ↑
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Move ${step.name} down`}
                        disabled={busy || index === steps.length - 1}
                        onClick={() => void move(index, 1)}
                      >
                        ↓
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        aria-label={`Edit ${step.name}`}
                        onClick={() => {
                          setEditingId(step.id);
                          setAdding(false);
                        }}
                      >
                        Edit
                      </Button>
                      {confirmDeleteId === step.id ? (
                        <>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={busy}
                            onClick={async () => {
                              const ok = await run(
                                () => removeStep(applicationId, step.id, step.version),
                                () => steps.filter((s) => s.id !== step.id)
                              );
                              if (ok) setConfirmDeleteId(null);
                            }}
                          >
                            Delete {step.name}?
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>
                            Keep
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          aria-label={`Delete ${step.name}`}
                          onClick={() => setConfirmDeleteId(step.id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {adding && (
        <div className="mt-4 rounded-xl border border-dashed border-border p-3 sm:p-4">
          <StepForm
            initialValues={emptyStepForm}
            submitLabel="Add step"
            submitting={busy}
            onCancel={() => setAdding(false)}
            onSubmit={async (values) => {
              const ok = await run(() => addStep(applicationId, toStepInput(values)), (created) => [...steps, created]);
              if (ok) setAdding(false);
            }}
          />
        </div>
      )}

      {state.kind === "ready" && (
        <TemplateTools
          stepNames={steps.map((s) => s.name)}
          busy={busy}
          onApply={(templateId) => run(() => applyTemplate(applicationId, templateId), (data) => data)}
        />
      )}

      {state.kind === "ready" && steps.length >= MAX_STEPS && (
        <p className="mt-3 text-xs text-muted-foreground">You reached the limit of {MAX_STEPS} steps for one application.</p>
      )}
    </div>
  );
}
