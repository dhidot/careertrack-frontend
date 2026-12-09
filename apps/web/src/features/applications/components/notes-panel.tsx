"use client";

import { useEffect, useId, useState, type FormEvent } from "react";

import { Button } from "@careertrack/ui/components/button";
import { Label } from "@careertrack/ui/components/label";

import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import { addNote, listNotes, removeNote, updateNote, type CareerResult } from "../lib/career-client";
import { useRefetchOnFocus } from "../lib/use-refetch-on-focus";
import { MAX_NOTES, MAX_NOTE_LENGTH, type Note } from "../types";

type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; notes: Note[] };

type Props = {
  applicationId: string;
  /** True while a note form is open, so the parent does not reload over it. */
  onWritingChange?: (writing: boolean) => void;
};

function formatDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Private notes of one application. Always rendered as plain text. */
export function NotesPanel({ applicationId, onWritingChange }: Props) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ message: string; reload: boolean } | null>(null);

  const writing = adding || editingId !== null;

  useEffect(() => {
    onWritingChange?.(writing);
  }, [writing, onWritingChange]);

  const reload = () => {
    setNotice(null);
    setEditingId(null);
    setConfirmDeleteId(null);
    setReloadKey((k) => k + 1);
  };

  useRefetchOnFocus(() => setReloadKey((k) => k + 1), writing || busy);

  useEffect(() => {
    let active = true;
    void listNotes(applicationId).then((result) => {
      if (!active) return;
      if (result.ok) {
        setState({ kind: "ready", notes: result.data });
      } else if (result.kind === "unauthenticated") {
        navigateToLogin();
      } else {
        // A failed background refresh keeps the notes already on screen.
        setState((previous) => (previous.kind === "ready" ? previous : { kind: "error", message: result.message }));
        setNotice({ message: result.message, reload: true });
      }
    });
    return () => {
      active = false;
    };
  }, [applicationId, reloadKey]);

  const notes = state.kind === "ready" ? state.notes : [];

  async function run<T>(action: () => Promise<CareerResult<T>>, apply: (data: T) => Note[]): Promise<boolean> {
    setBusy(true);
    setNotice(null);
    const result = await action();
    setBusy(false);

    if (result.ok) {
      setState({ kind: "ready", notes: apply(result.data) });
      return true;
    }
    if (result.kind === "unauthenticated") {
      navigateToLogin();
    } else {
      const stale = result.kind === "conflict" || result.kind === "note-not-found";
      setNotice({
        message: stale
          ? editingId
            ? "This note was changed elsewhere. Copy your text first, then reload."
            : "This note was changed elsewhere. Reload to see the latest."
          : result.message,
        reload: stale,
      });
    }
    return false;
  }

  return (
    <div className="rounded-2xl border border-border bg-card surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">Notes</h3>
          <p className="mt-1 text-sm text-muted-foreground">Private notes about this application.</p>
        </div>
        {!writing && state.kind === "ready" && notes.length < MAX_NOTES && (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => {
              setNotice(null);
              setConfirmDeleteId(null);
              setAdding(true);
            }}
          >
            Add note
          </Button>
        )}
      </div>

      {notice && (
        <div role="alert" className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p>{notice.message}</p>
          {notice.reload && (
            <Button variant="outline" size="sm" className="mt-2" onClick={reload}>
              Reload notes
            </Button>
          )}
        </div>
      )}

      {state.kind === "loading" && <div aria-busy="true" className="mt-4 h-20 animate-pulse rounded-xl bg-muted" />}

      {state.kind === "ready" && notes.length === 0 && !adding && (
        <p className="mt-4 text-sm text-muted-foreground">No notes yet.</p>
      )}

      {adding && (
        <div className="mt-4 rounded-xl border border-dashed border-border p-3 sm:p-4">
          <NoteForm
            label="New note"
            initialValue=""
            submitting={busy}
            onCancel={() => {
              setAdding(false);
              setNotice(null);
            }}
            onSubmit={async (body) => {
              const ok = await run(() => addNote(applicationId, body), (created) => [created, ...notes]);
              if (ok) setAdding(false);
            }}
          />
        </div>
      )}

      {notes.length > 0 && (
        <ul className="mt-4 space-y-2">
          {notes.map((note) => {
            const created = formatDateTime(note.createdAt);
            return (
              <li key={note.id} className="rounded-xl border border-border p-3 sm:p-4">
                {editingId === note.id ? (
                  <NoteForm
                    label="Edit note"
                    initialValue={note.body}
                    submitting={busy}
                    onCancel={() => {
                      setEditingId(null);
                      setNotice(null);
                    }}
                    onSubmit={async (body) => {
                      const ok = await run(
                        () => updateNote(applicationId, note.id, note.version, body),
                        (updated) => notes.map((n) => (n.id === updated.id ? updated : n))
                      );
                      if (ok) setEditingId(null);
                    }}
                  />
                ) : (
                  <>
                    <p className="text-sm whitespace-pre-wrap wrap-anywhere">{note.body}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        <time dateTime={note.createdAt}>{created}</time>
                        {note.version > 0 && ` · edited ${formatDateTime(note.updatedAt)}`}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {confirmDeleteId === note.id ? (
                          <>
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={busy}
                              onClick={async () => {
                                const ok = await run(
                                  () => removeNote(applicationId, note.id, note.version),
                                  () => notes.filter((n) => n.id !== note.id)
                                );
                                if (ok) setConfirmDeleteId(null);
                              }}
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
                              disabled={busy || writing}
                              aria-label={`Edit note from ${created}`}
                              onClick={() => {
                                setNotice(null);
                                setConfirmDeleteId(null);
                                setEditingId(note.id);
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy || writing}
                              aria-label={`Delete note from ${created}`}
                              onClick={() => setConfirmDeleteId(note.id)}
                            >
                              Delete
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {notes.length >= MAX_NOTES && (
        <p className="mt-3 text-xs text-muted-foreground">You reached the limit of {MAX_NOTES} notes for one application.</p>
      )}
    </div>
  );
}

function NoteForm({
  label,
  initialValue,
  submitting,
  onSubmit,
  onCancel,
}: {
  label: string;
  initialValue: string;
  submitting: boolean;
  onSubmit: (body: string) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const body = value.trim();
    if (!body) {
      setError("Write something first");
      return;
    }
    setError(null);
    onSubmit(body);
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rows={5}
        maxLength={MAX_NOTE_LENGTH}
        readOnly={submitting}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error ${id}-count` : `${id}-count`}
        className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-count`} className="text-xs text-muted-foreground tabular-nums">
          {value.length} / {MAX_NOTE_LENGTH}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={submitting} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? "Saving…" : "Save note"}
          </Button>
        </div>
      </div>
    </form>
  );
}
