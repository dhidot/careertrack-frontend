"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@careertrack/ui/components/button";

import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import { deleteCv, downloadCv, getCv, uploadCv, type Cv, type CvResult } from "../lib/cv-client";
import { checkCv, formatSize } from "../lib/cv-rules";

type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; cv: Cv | null };
type Busy = "upload" | "download" | "delete" | null;

export function CvPage() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState<Busy>(null);
  const [confirm, setConfirm] = useState<"replace" | "delete" | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void getCv().then((result) => {
      if (!active) return;
      if (result.ok) setState({ kind: "ready", cv: result.data });
      else if (result.kind === "unauthenticated") navigateToLogin();
      else setState({ kind: "error", message: result.message });
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const cv = state.kind === "ready" ? state.cv : null;

  async function run<T>(
    kind: Exclude<Busy, null>,
    action: () => Promise<CvResult<T>>,
    done: (data: T) => void
  ): Promise<void> {
    setBusy(kind);
    setMessage(null);
    setConfirm(null);
    const result = await action();
    setBusy(null);
    if (result.ok) {
      done(result.data);
    } else if (result.kind === "unauthenticated") {
      navigateToLogin();
    } else {
      setMessage({ text: result.message, error: true });
      // Shows the real state, e.g. when an upload arrived but its answer was lost.
      if (kind !== "download" || result.kind === "stale") setReloadKey((k) => k + 1);
    }
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    const problem = await checkCv(file);
    if (problem) {
      setConfirm(null);
      setMessage({ text: problem, error: true });
      return;
    }
    await run("upload", () => uploadCv(file), (saved) => {
      setState({ kind: "ready", cv: saved });
      setMessage({ text: "Your CV was saved.", error: false });
    });
  }

  const download = () =>
    run("download", downloadCv, (blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = cv?.fileName ?? "CV.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    });

  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 px-5 py-8 sm:px-8">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">My CV</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Keep one CV here. Only you can download it. PDF, up to 2 MB, at most 5 uploads a day.
        </p>
        <p className="mt-2 text-sm">
          No PDF yet, or want a clean one?{" "}
          <Link href="/cv/builder" className="font-medium underline underline-offset-4">
            Build your CV in the app
          </Link>
        </p>
      </div>

      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="CV file"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Lets the same file be chosen again.
          event.target.value = "";
          void choose(file);
        }}
      />

      {state.kind === "loading" && <div aria-busy="true" className="h-28 animate-pulse rounded-2xl bg-muted" />}

      {state.kind === "error" && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
          <p>{state.message}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setState({ kind: "loading" });
              setReloadKey((k) => k + 1);
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {state.kind === "ready" && !cv && (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <p className="text-sm text-muted-foreground">You have not uploaded a CV yet.</p>
          <Button className="mt-4" disabled={busy !== null} onClick={() => input.current?.click()}>
            {busy === "upload" ? "Uploading…" : "Upload CV"}
          </Button>
        </div>
      )}

      {cv && (
        <div className="rounded-2xl border border-border bg-card surface p-5 sm:p-6">
          <h3 className="font-semibold wrap-anywhere">{cv.fileName}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatSize(cv.sizeBytes)} · Uploaded{" "}
            {new Date(cv.uploadedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
          </p>

          {confirm === null ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button disabled={busy !== null} onClick={() => void download()}>
                {busy === "download" ? "Preparing…" : "Download"}
              </Button>
              <Button variant="outline" disabled={busy !== null} onClick={() => setConfirm("replace")}>
                {busy === "upload" ? "Uploading…" : "Replace"}
              </Button>
              <Button variant="ghost" disabled={busy !== null} onClick={() => setConfirm("delete")}>
                {busy === "delete" ? "Deleting…" : "Delete"}
              </Button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <p className="text-sm">
                {confirm === "replace"
                  ? "The current file will be deleted permanently once the new one is saved."
                  : "This file will be deleted permanently."}
              </p>
              <div className="flex flex-wrap gap-2">
                {confirm === "replace" ? (
                  <Button onClick={() => input.current?.click()}>Choose new file</Button>
                ) : (
                  <Button
                    variant="destructive"
                    onClick={() =>
                      void run("delete", () => deleteCv(cv.id), () => {
                        setState({ kind: "ready", cv: null });
                        setMessage({ text: "Your CV was deleted.", error: false });
                      })
                    }
                  >
                    Delete permanently
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setConfirm(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {message && (
        <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "text-destructive" : "text-muted-foreground"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
