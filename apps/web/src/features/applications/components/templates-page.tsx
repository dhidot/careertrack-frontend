"use client";

import { useEffect, useId, useState, type FormEvent } from "react";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import {
  createTemplate,
  listTemplates,
  removeTemplate,
  updateTemplate,
  type CareerResult,
  type StepTemplateInput,
} from "../lib/career-client";
import { MAX_STEPS, MAX_TEMPLATES, type StepTemplate } from "../types";

type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; templates: StepTemplate[] };

const byName = (a: StepTemplate, b: StepTemplate) => a.name.localeCompare(b.name);

/** One step per line; blank lines are ignored. */
export function parseSteps(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function TemplatesPage() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  /** Template id being edited, "new", or null. */
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ message: string; reload: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    void listTemplates().then((result) => {
      if (!active) return;
      if (result.ok) setState({ kind: "ready", templates: result.data });
      else if (result.kind === "unauthenticated") navigateToLogin();
      else setState({ kind: "error", message: result.message });
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const templates = state.kind === "ready" ? state.templates : [];

  const reload = () => {
    setNotice(null);
    setEditing(null);
    setConfirmDeleteId(null);
    setState({ kind: "loading" });
    setReloadKey((k) => k + 1);
  };

  const open = (target: string) => {
    setNotice(null);
    setConfirmDeleteId(null);
    setEditing(target);
  };

  const close = () => {
    setNotice(null);
    setEditing(null);
  };

  async function run<T>(action: () => Promise<CareerResult<T>>, apply: (data: T) => StepTemplate[]): Promise<void> {
    setBusy(true);
    setNotice(null);
    const result = await action();
    setBusy(false);

    if (result.ok) {
      setState({ kind: "ready", templates: apply(result.data) });
      setEditing(null);
      setConfirmDeleteId(null);
    } else if (result.kind === "unauthenticated") {
      navigateToLogin();
    } else {
      const stale = result.kind === "conflict" || result.kind === "template-not-found";
      setNotice({
        message: !stale
          ? result.message
          : editing
            ? "This template was changed elsewhere. Copy your text first, then reload."
            : "This template was changed elsewhere. Reload to see the latest.",
        reload: stale,
      });
    }
  }

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Step templates</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Save a list of steps once and use it for other applications. Changing a template does not change
            applications that already used it.
          </p>
        </div>
        {state.kind === "ready" && !editing && templates.length < MAX_TEMPLATES && (
          <Button size="lg" disabled={busy} onClick={() => open("new")}>
            Add template
          </Button>
        )}
      </div>

      {notice && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p>{notice.message}</p>
          {notice.reload && (
            <Button variant="outline" size="sm" className="mt-2" onClick={reload}>
              Reload templates
            </Button>
          )}
        </div>
      )}

      {state.kind === "loading" && <div aria-busy="true" className="h-24 animate-pulse rounded-2xl bg-muted" />}

      {state.kind === "error" && (
        <div role="alert" className="text-sm text-destructive">
          <p>{state.message}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {editing === "new" && (
        <div className="rounded-2xl border border-border bg-card surface p-5 sm:p-6">
          <TemplateForm
            submitting={busy}
            onCancel={close}
            onSubmit={(input) => void run(() => createTemplate(input), (created) => [...templates, created].sort(byName))}
          />
        </div>
      )}

      {state.kind === "ready" && templates.length === 0 && editing !== "new" && (
        <p className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center text-sm text-muted-foreground">
          No templates yet. For example: Psychotest, HR interview, User interview.
        </p>
      )}

      {templates.length > 0 && (
        <ul className="space-y-3">
          {templates.map((template) => (
            <li key={template.id} className="rounded-2xl border border-border bg-card surface p-5">
              {editing === template.id ? (
                <TemplateForm
                  template={template}
                  submitting={busy}
                  onCancel={close}
                  onSubmit={(input) =>
                    void run(
                      () => updateTemplate(template.id, template.version, input),
                      (updated) => templates.map((t) => (t.id === updated.id ? updated : t)).sort(byName)
                    )
                  }
                />
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold wrap-anywhere">{template.name}</h3>
                    <ol className="mt-2 list-inside list-decimal text-sm text-muted-foreground">
                      {template.stepNames.map((step, index) => (
                        <li key={index} className="wrap-anywhere">
                          {step}
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {confirmDeleteId === template.id ? (
                      <>
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void run(
                              () => removeTemplate(template.id, template.version),
                              () => templates.filter((t) => t.id !== template.id)
                            )
                          }
                        >
                          Delete permanently
                        </Button>
                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirmDeleteId(null)}>
                          Keep
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy || editing !== null}
                          aria-label={`Edit ${template.name}`}
                          onClick={() => open(template.id)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy || editing !== null}
                          aria-label={`Delete ${template.name}`}
                          onClick={() => setConfirmDeleteId(template.id)}
                        >
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {templates.length >= MAX_TEMPLATES && (
        <p className="text-xs text-muted-foreground">You reached the limit of {MAX_TEMPLATES} templates.</p>
      )}
    </section>
  );
}

function TemplateForm({
  template,
  submitting,
  onSubmit,
  onCancel,
}: {
  template?: StepTemplate;
  submitting: boolean;
  onSubmit: (input: StepTemplateInput) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(template?.name ?? "");
  const [text, setText] = useState(template?.stepNames.join("\n") ?? "");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const stepNames = parseSteps(text);
    const problem = !name.trim()
      ? "Template name is required"
      : stepNames.length === 0
        ? "Add at least one step"
        : stepNames.length > MAX_STEPS
          ? `At most ${MAX_STEPS} steps`
          : stepNames.some((s) => s.length > 100)
            ? "Each step can have at most 100 characters"
            : null;
    setError(problem);
    if (!problem) onSubmit({ name: name.trim(), stepNames });
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-name`}>Template name</Label>
        <Input
          id={`${id}-name`}
          value={name}
          maxLength={100}
          autoComplete="off"
          placeholder="e.g. Bank process"
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-steps`}>Steps, one per line</Label>
        <textarea
          id={`${id}-steps`}
          value={text}
          rows={6}
          placeholder={"Psychotest\nHR interview\nUser interview"}
          onChange={(event) => setText(event.target.value)}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        />
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" disabled={submitting} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? "Saving…" : "Save template"}
        </Button>
      </div>
    </form>
  );
}
