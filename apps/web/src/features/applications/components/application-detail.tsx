"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@careertrack/ui/components/button";

import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import {
  changeStatus,
  getApplication,
  getTimeline,
  setArchived,
  updateApplication,
  type CareerResult,
} from "../lib/career-client";
import { useRefetchOnFocus } from "../lib/use-refetch-on-focus";
import { toApplicationInput, type ApplicationFormValues } from "../schemas/application-form-schema";
import {
  APPLICATION_STATUSES,
  statusLabels,
  stepStateLabels,
  workModeLabels,
  type ApplicationDetail as Detail,
  type ApplicationStatus,
  type Step,
  type TimelineEntry,
} from "../types";
import { ApplicationForm, selectClassName } from "./application-form";
import { formatDate } from "./applications-list";
import { StatusBadge } from "./status-badge";
import { StepTracker } from "./step-tracker";
import { StepsPanel } from "./steps-panel";

type LoadState =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "error"; message: string }
  | { kind: "ready"; application: Detail; timeline: TimelineEntry[] };

function describe(entry: TimelineEntry): string {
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

function formatDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function toFormValues(a: Detail): ApplicationFormValues {
  return {
    companyName: a.companyName,
    positionTitle: a.positionTitle,
    jobUrl: a.jobUrl ?? "",
    location: a.location ?? "",
    workMode: a.workMode ?? "",
    status: a.status,
    appliedAt: a.appliedAt ?? "",
  };
}

/** Only render links we know are http(s), even though the API validates too. */
function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function ApplicationDetail({ id }: { id: string }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ message: string; conflict: boolean } | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>();

  // Bumped to refetch (retry, "Reload latest" after a conflict).
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  // Steps as last loaded by the Steps card; null until it has loaded.
  const [steps, setSteps] = useState<Step[] | null>(null);

  // Status changed on another device? Reload when the user comes back,
  // but never while the edit form is open (its version must stay put).
  useRefetchOnFocus(reload, editing || busy);

  useEffect(() => {
    let active = true;

    void Promise.all([getApplication(id), getTimeline(id)]).then(([application, timeline]) => {
      if (!active) return;
      if (!application.ok) {
        if (application.kind === "unauthenticated") navigateToLogin();
        else if (application.kind === "not-found") setState({ kind: "not-found" });
        else setState({ kind: "error", message: application.message });
        return;
      }
      setState({
        kind: "ready",
        application: application.data,
        timeline: timeline.ok ? timeline.data : [],
      });
    });

    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  /** Shared handling for every change: refresh timeline on success, explain 409. */
  async function applyChange(action: () => Promise<CareerResult<Detail>>): Promise<boolean> {
    setBusy(true);
    setNotice(null);
    setServerErrors(undefined);
    const result = await action();
    setBusy(false);

    if (result.ok) {
      const timeline = await getTimeline(id);
      setState((previous) => ({
        kind: "ready",
        application: result.data,
        timeline: timeline.ok ? timeline.data : previous.kind === "ready" ? previous.timeline : [],
      }));
      return true;
    }

    if (result.kind === "unauthenticated") {
      navigateToLogin();
    } else if (result.kind === "not-found") {
      setState({ kind: "not-found" });
    } else {
      setNotice({ message: result.message, conflict: result.kind === "conflict" });
      setServerErrors(result.fieldErrors);
    }
    return false;
  }

  /** Steps changed: refresh only the history, the application itself did not change. */
  async function refreshTimeline() {
    const timeline = await getTimeline(id);
    if (timeline.ok) {
      setState((previous) => (previous.kind === "ready" ? { ...previous, timeline: timeline.data } : previous));
    }
  }

  if (state.kind === "loading") {
    return (
      <section aria-busy="true" className="mx-auto w-full max-w-4xl space-y-4 px-5 py-8 sm:px-8">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
        <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      </section>
    );
  }

  if (state.kind === "not-found" || state.kind === "error") {
    return (
      <section className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8">
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <h2 className="text-lg font-semibold">
            {state.kind === "not-found" ? "Application not found" : "Could not load this application"}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {state.kind === "not-found" ? "It may have been removed, or the link is wrong." : state.message}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            {state.kind === "error" && (
              <Button
                variant="outline"
                onClick={() => {
                  setState({ kind: "loading" });
                  reload();
                }}
              >
                Try again
              </Button>
            )}
            <Link href="/applications" className="inline-flex h-8 items-center rounded-lg px-2.5 text-sm font-medium hover:bg-muted">
              Back to applications
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const a = state.application;
  const jobUrl = safeHttpUrl(a.jobUrl);
  const facts: [string, string][] = [
    ["Location", a.location ?? "—"],
    ["Work mode", a.workMode ? workModeLabels[a.workMode] : "—"],
    ["Applied on", formatDate(a.appliedAt) || "—"],
    ["Added", formatDate(a.createdAt)],
  ];

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6 px-5 py-8 sm:px-8">
      <Link href="/applications" className="text-sm text-muted-foreground hover:text-foreground">
        ← Applications
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{a.companyName}</p>
          <h2 className="mt-1 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{a.positionTitle}</h2>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={a.status} />
            {a.archived && (
              <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                Archived
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="status-select">
            Change status
          </label>
          <select
            id="status-select"
            value={a.status}
            disabled={busy || editing}
            onChange={(event) =>
              void applyChange(() => changeStatus(a.id, a.version, event.target.value as ApplicationStatus))
            }
            className={`${selectClassName} w-40`}
          >
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabels[s]}
              </option>
            ))}
          </select>
          {!editing && (
            <Button variant="outline" disabled={busy} onClick={() => setEditing(true)}>
              Edit
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={busy || editing}
            onClick={() => void applyChange(() => setArchived(a.id, a.version, !a.archived))}
          >
            {a.archived ? "Restore" : "Archive"}
          </Button>
        </div>
      </div>

      {steps && <StepTracker steps={steps} />}

      {notice && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p>{notice.message}</p>
          {notice.conflict && (
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                setNotice(null);
                setEditing(false);
                reload();
              }}
            >
              Reload latest
            </Button>
          )}
        </div>
      )}

      {editing ? (
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h3 className="mb-4 text-base font-semibold">Edit details</h3>
          <ApplicationForm
            initialValues={toFormValues(a)}
            showStatus={false}
            submitLabel="Save changes"
            submitting={busy}
            serverErrors={serverErrors}
            onSubmit={async (values) => {
              if (await applyChange(() => updateApplication(a.id, a.version, toApplicationInput(values)))) {
                setEditing(false);
              }
            }}
            onCancel={() => {
              setEditing(false);
              setNotice(null);
            }}
          />
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <dl className="grid gap-4 sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-sm">{value}</dd>
              </div>
            ))}
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-muted-foreground">Job link</dt>
              <dd className="mt-1 text-sm break-all">
                {jobUrl ? (
                  <a href={jobUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline-offset-4 hover:underline">
                    {jobUrl}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>
        </div>
      )}

      <StepsPanel
        applicationId={a.id}
        status={a.status}
        onActivity={() => void refreshTimeline()}
        onApplyStatus={(status) => applyChange(() => changeStatus(a.id, a.version, status))}
        onStepsChange={setSteps}
      />

      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h3 className="text-base font-semibold">History</h3>
        {state.timeline.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No history yet.</p>
        ) : (
          <ol className="mt-4 space-y-4 border-l border-border pl-5">
            {state.timeline.map((entry, index) => (
              <li key={`${entry.occurredAt}-${index}`} className="relative">
                <span aria-hidden="true" className="absolute top-1.5 -left-[25px] h-2 w-2 rounded-full bg-primary" />
                <p className="text-sm">{describe(entry)}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(entry.occurredAt)}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
