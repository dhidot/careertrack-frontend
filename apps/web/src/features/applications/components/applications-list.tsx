"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import { createApplication, listApplications, listTemplates } from "../lib/career-client";
import {
  emptyApplicationForm,
  toApplicationInput,
  type ApplicationFormValues,
} from "../schemas/application-form-schema";
import {
  APPLICATION_STATUSES,
  statusLabels,
  workModeLabels,
  type ApplicationPage,
  type ApplicationStatus,
  type StepTemplate,
} from "../types";
import { ApplicationForm, selectClassName } from "./application-form";
import { ProgressChip } from "./progress-chip";
import { CompanyMark } from "./company-mark";
import { StatusBadge } from "./status-badge";
import { ViewSwitch } from "./view-switch";

const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 300;

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; page: ApplicationPage };

export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function ApplicationsList() {
  const [archived, setArchived] = useState(false);
  const [status, setStatus] = useState<ApplicationStatus | "">("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>();

  const [templates, setTemplates] = useState<StepTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");

  // Bumped to refetch with the same filters (retry, after create).
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  // Debounce typing in the search box.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setPage(0);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // The previous list stays on screen while new filters load. `active`
  // drops responses of requests superseded by newer filters.
  useEffect(() => {
    let active = true;

    void listApplications({ archived, status: status || null, q: query, page, size: PAGE_SIZE }).then((result) => {
      if (!active) return;
      if (result.ok) {
        setState({ kind: "ready", page: result.data });
      } else if (result.kind === "unauthenticated") {
        navigateToLogin();
      } else {
        setState({ kind: "error", message: result.message });
      }
    });

    return () => {
      active = false;
    };
  }, [archived, status, query, page, reloadKey]);

  /** Templates are optional: without them the form still works. */
  function openForm() {
    setCreating(true);
    setTemplateId("");
    void listTemplates().then((result) => setTemplates(result.ok ? result.data : []));
  }

  async function handleCreate(values: ApplicationFormValues) {
    setSubmitting(true);
    setFormError(null);
    setServerErrors(undefined);

    const result = await createApplication({
      ...toApplicationInput(values),
      status: values.status,
      ...(templateId ? { templateId } : {}),
    });
    setSubmitting(false);

    if (result.ok) {
      setCreating(false);
      setArchived(false);
      setStatus("");
      setSearch("");
      setQuery("");
      setPage(0);
      reload();
      return;
    }
    if (result.kind === "unauthenticated") {
      navigateToLogin();
      return;
    }
    setFormError(result.message);
    setServerErrors(result.fieldErrors);
  }

  const filtered = Boolean(status || query.trim());

  return (
    <section className="mx-auto w-full max-w-7xl space-y-6 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Applications</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Every job you are interested in, applied to or interviewing for.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ViewSwitch current="list" />
          {!creating && (
            <Button size="lg" onClick={openForm}>
              Add application
            </Button>
          )}
        </div>
      </div>

      {creating && (
        <div className="rounded-2xl border border-border bg-card surface p-5 sm:p-6">
          <h3 className="mb-4 text-base font-semibold">New application</h3>
          <ApplicationForm
            initialValues={emptyApplicationForm}
            showStatus
            submitLabel="Save application"
            submitting={submitting}
            serverErrors={serverErrors}
            formError={formError}
            onSubmit={handleCreate}
            onCancel={() => {
              setCreating(false);
              setFormError(null);
              setServerErrors(undefined);
            }}
          >
            {templates.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="new-application-template">Step template (optional)</Label>
                <select
                  id="new-application-template"
                  value={templateId}
                  disabled={submitting}
                  onChange={(event) => setTemplateId(event.target.value)}
                  className={selectClassName}
                >
                  <option value="">No template</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.stepNames.length})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </ApplicationForm>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Active or archived" className="inline-flex rounded-lg border border-border bg-muted p-0.5">
          {[
            { label: "Active", value: false },
            { label: "Archived", value: true },
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={archived === tab.value}
              onClick={() => {
                setArchived(tab.value);
                setPage(0);
              }}
              className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
                archived === tab.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search company or position"
          aria-label="Search company or position"
          maxLength={100}
          className="w-full sm:w-64"
        />

        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as ApplicationStatus | "");
            setPage(0);
          }}
          aria-label="Filter by status"
          className={`${selectClassName} w-full sm:w-44`}
        >
          <option value="">All statuses</option>
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
      </div>

      {state.kind === "loading" && (
        <div aria-busy="true" className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      )}

      {state.kind === "error" && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
          <p>{state.message}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setState({ kind: "loading" });
              reload();
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {state.kind === "ready" && state.page.items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <h3 className="text-lg font-semibold">
            {filtered ? "No matching applications" : archived ? "No archived applications" : "No applications yet"}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            {filtered
              ? "Try another search or status."
              : archived
                ? "Applications you archive will appear here."
                : "Add the first job you are interested in to start tracking it."}
          </p>
        </div>
      )}

      {state.kind === "ready" && state.page.items.length > 0 && (
        <>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card surface">
            {state.page.items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/applications/${item.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                >
                  <CompanyMark name={item.companyName} status={item.status} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.positionTitle}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {[item.companyName, item.location, item.workMode ? workModeLabels[item.workMode] : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {item.progress && (
                      <div className="mt-1 flex">
                        <ProgressChip progress={item.progress} />
                      </div>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Updated {formatDate(item.updatedAt)}
                  </span>
                  <StatusBadge status={item.status} />
                </Link>
              </li>
            ))}
          </ul>

          {state.page.totalPages > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {state.page.page + 1} of {state.page.totalPages} · {state.page.totalItems} applications
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= state.page.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
