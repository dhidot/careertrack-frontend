"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";

import { useAuth } from "@/features/auth/components/auth-provider";
import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import { getCvDraft, saveCvDraft, uploadCv } from "../lib/cv-client";
import { checkCv } from "../lib/cv-rules";
import { layoutCv, pdfFileName } from "../lib/cv-layout";
import { ClassicPreview } from "./classic-preview";
import {
  KIND_INFO,
  LIMITS,
  SECTION_KINDS,
  dateProblem,
  draftProblem,
  draftWarnings,
  move,
  newDraft,
  newItem,
  newSection,
  type CvDraft,
  type CvItem,
  type CvProfile,
  type CvSection,
  type SectionKind,
} from "../lib/cv-draft";

/** Wait this long after the last change before saving. */
export const SAVE_DELAY_MS = 1_500;

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready" };
type Save =
  | { kind: "saved" }
  | { kind: "waiting" }
  | { kind: "saving" }
  | { kind: "invalid"; message: string }
  | { kind: "failed"; message: string }
  | { kind: "conflict"; message: string };

export function CvBuilder() {
  const { user } = useAuth();
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [draft, setDraft] = useState<CvDraft | null>(null);
  const [save, setSave] = useState<Save>({ kind: "saved" });
  const [changes, setChanges] = useState(0);
  const [view, setView] = useState<"edit" | "preview">("edit");

  // Kept in refs so a save in progress always sees the latest values.
  const latest = useRef<CvDraft | null>(null);
  const revision = useRef(0);
  const unsaved = useRef(false);
  const inFlight = useRef(false);
  const stopped = useRef(false);

  useEffect(() => {
    let active = true;
    void getCvDraft().then((result) => {
      if (!active) return;
      if (!result.ok) {
        if (result.kind === "unauthenticated") navigateToLogin();
        else setLoad({ kind: "error", message: result.message });
        return;
      }
      const start = result.data?.content ?? newDraft(user?.username ?? "", user?.email ?? "");
      revision.current = result.data?.revision ?? 0;
      latest.current = start;
      unsaved.current = false;
      stopped.current = false;
      setDraft(start);
      setSave({ kind: "saved" });
      setLoad({ kind: "ready" });
    });
    return () => {
      active = false;
    };
    // The account only fills in a brand-new CV; it does not need to trigger a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  /** Saves until nothing is left to save. Only one save runs at a time. */
  const send = useCallback(async () => {
    if (inFlight.current) return;

    while (unsaved.current && !stopped.current && latest.current) {
      const content = latest.current;
      const problem = draftProblem(content);
      if (problem) {
        setSave({ kind: "invalid", message: problem });
        return;
      }

      inFlight.current = true;
      // Changes made while this save runs set it back to true, and the loop sends them next.
      unsaved.current = false;
      setSave({ kind: "saving" });
      const result = await saveCvDraft(revision.current, content);
      inFlight.current = false;

      if (!result.ok) {
        unsaved.current = true;
        if (result.kind === "unauthenticated") {
          navigateToLogin();
        } else if (result.kind === "stale") {
          stopped.current = true;
          setSave({ kind: "conflict", message: result.message });
        } else {
          setSave({ kind: "failed", message: result.message });
        }
        return;
      }
      revision.current = result.data.revision;
    }
    if (!stopped.current) setSave({ kind: "saved" });
  }, []);

  // Saves a moment after the user stops typing.
  useEffect(() => {
    if (changes === 0) return;
    const timer = setTimeout(() => void send(), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [changes, send]);

  // Warns before leaving with changes that are not on the server yet.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (unsaved.current || inFlight.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  function change(update: (draft: CvDraft) => CvDraft) {
    const current = latest.current;
    if (!current) return;
    const next = update(current);
    latest.current = next;
    unsaved.current = true;
    setDraft(next);
    if (!stopped.current) setSave({ kind: "waiting" });
    setChanges((n) => n + 1);
  }

  const setProfile = (profile: Partial<CvProfile>) =>
    change((d) => ({ ...d, profile: { ...d.profile, ...profile } }));
  const setSection = (id: string, update: (section: CvSection) => CvSection) =>
    change((d) => ({ ...d, sections: d.sections.map((s) => (s.id === id ? update(s) : s)) }));

  if (load.kind === "loading") {
    return (
      <Shell>
        <div aria-busy="true" className="h-64 animate-pulse rounded-2xl bg-muted" />
      </Shell>
    );
  }
  if (load.kind === "error" || !draft) {
    return (
      <Shell>
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
          <p>{load.kind === "error" ? load.message : "Something went wrong"}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => {
            setLoad({ kind: "loading" });
            setReloadKey((k) => k + 1);
          }}>
            Try again
          </Button>
        </div>
      </Shell>
    );
  }

  const warning = draftWarnings(draft);

  return (
    <Shell status={<SaveStatus save={save} onRetry={() => void send()} onReload={() => {
      setLoad({ kind: "loading" });
      setReloadKey((k) => k + 1);
    }} />}>
      {/* On small screens the form and the preview take turns. */}
      <div role="tablist" aria-label="View" className="flex gap-1 rounded-lg bg-muted p-1 lg:hidden">
        {(["edit", "preview"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium ${view === v ? "bg-background shadow-sm" : "text-muted-foreground"}`}
          >
            {v === "edit" ? "Edit" : "Preview"}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
        <div className={`space-y-5 ${view === "preview" ? "hidden lg:block" : ""}`}>
          {warning && (
            <p role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              {warning}
            </p>
          )}

          <ProfileCard profile={draft.profile} onChange={setProfile} />

          {draft.sections.map((section, index) => (
            <SectionCard
              key={section.id}
              section={section}
              first={index === 0}
              last={index === draft.sections.length - 1}
              onChange={(update) => setSection(section.id, update)}
              onMove={(by) => change((d) => ({ ...d, sections: move(d.sections, index, by) }))}
              onRemove={() => change((d) => ({ ...d, sections: d.sections.filter((s) => s.id !== section.id) }))}
            />
          ))}

          <AddSection
            full={draft.sections.length >= LIMITS.sections}
            onAdd={(kind) => change((d) => ({ ...d, sections: [...d.sections, newSection(kind)] }))}
          />
        </div>

        <div className={`space-y-3 lg:sticky lg:top-4 ${view === "edit" ? "hidden lg:block" : ""}`}>
          <PdfActions draft={draft} />
          <ClassicPreview layout={layoutCv(draft)} />
          <p className="text-xs text-muted-foreground">Page breaks are shown in the PDF, not in this preview.</p>
        </div>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------------------

function Shell({ children, status }: { children: ReactNode; status?: ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-6xl space-y-5 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/cv" className="text-sm text-muted-foreground hover:text-foreground">
            ← My CV
          </Link>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">CV builder</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Fill in the parts you need. Changes are saved automatically. Use **bold** and _italic_ in text.
          </p>
        </div>
        {status}
      </div>
      {children}
    </section>
  );
}

type PdfBusy = "download" | "save" | null;

/** Makes the PDF in the browser. The PDF code is loaded only on the first click. */
async function makePdf(draft: CvDraft): Promise<Blob> {
  const { renderClassicPdf } = await import("../pdf/classic-pdf");
  return renderClassicPdf(layoutCv(draft));
}

function PdfActions({ draft }: { draft: CvDraft }) {
  const [busy, setBusy] = useState<PdfBusy>(null);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const fileName = pdfFileName(draft.profile.fullName);

  async function build(): Promise<Blob | null> {
    try {
      return await makePdf(draft);
    } catch {
      setMessage({ text: "The PDF could not be made. Please try again.", error: true });
      return null;
    }
  }

  async function download() {
    setBusy("download");
    setMessage(null);
    const blob = await build();
    setBusy(null);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function saveAsMyCv() {
    setConfirming(false);
    setBusy("save");
    setMessage(null);
    const blob = await build();
    if (!blob) {
      setBusy(null);
      return;
    }
    const file = new File([blob], fileName, { type: "application/pdf" });
    const problem = await checkCv(file);
    if (problem) {
      setBusy(null);
      setMessage({ text: problem, error: true });
      return;
    }
    const result = await uploadCv(file);
    setBusy(null);
    if (result.ok) setMessage({ text: "Saved as My CV.", error: false });
    else if (result.kind === "unauthenticated") navigateToLogin();
    else setMessage({ text: result.message, error: true });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy !== null} onClick={() => void download()}>
          {busy === "download" ? "Making PDF…" : "Download PDF"}
        </Button>
        <Button variant="outline" disabled={busy !== null} onClick={() => setConfirming(true)}>
          {busy === "save" ? "Saving…" : "Save as My CV"}
        </Button>
      </div>
      {confirming && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          <span>This replaces the file in My CV and counts as one of your 5 uploads today.</span>
          <Button size="sm" onClick={() => void saveAsMyCv()}>Replace My CV</Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
        </div>
      )}
      {message && (
        <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "text-destructive" : "text-muted-foreground"}`}>
          {message.text}
          {!message.error && (
            <>
              {" "}
              <Link href="/cv" className="underline">Open My CV</Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}

function SaveStatus({ save, onRetry, onReload }: { save: Save; onRetry: () => void; onReload: () => void }) {
  const text: Record<Save["kind"], string> = {
    saved: "All changes saved",
    waiting: "Unsaved changes",
    saving: "Saving…",
    invalid: "",
    failed: "",
    conflict: "",
  };
  if (save.kind === "invalid" || save.kind === "failed") {
    return (
      <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
        <span>{save.message}</span>
        {save.kind === "failed" && <Button size="sm" variant="outline" onClick={onRetry}>Retry</Button>}
      </div>
    );
  }
  if (save.kind === "conflict") {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
        <span>{save.message} Changes made here since then will be lost.</span>
        <Button size="sm" variant="outline" onClick={onReload}>Reload</Button>
      </div>
    );
  }
  return <p role="status" className="text-sm text-muted-foreground">{text[save.kind]}</p>;
}

function Card({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <div className={`space-y-4 rounded-2xl border border-border bg-card surface p-5 sm:p-6 ${muted ? "opacity-60" : ""}`}>
      {children}
    </div>
  );
}

function Field({
  label,
  value,
  max,
  onChange,
  placeholder,
  invalid = false,
  className = "",
}: {
  label: string;
  value: string;
  max: number;
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  className?: string;
}) {
  return (
    <label className={`grid gap-1.5 text-sm ${className}`}>
      <span className="font-medium">{label}</span>
      <Input
        value={value}
        maxLength={max}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function ProfileCard({ profile, onChange }: { profile: CvProfile; onChange: (p: Partial<CvProfile>) => void }) {
  const setLink = (index: number, value: string) =>
    onChange({ links: profile.links.map((l, i) => (i === index ? value : l)) });

  return (
    <Card>
      <h3 className="font-semibold">Profile</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" value={profile.fullName} max={LIMITS.fullName} onChange={(fullName) => onChange({ fullName })} />
        <Field label="Headline" placeholder="Backend Engineer" value={profile.headline} max={LIMITS.headline}
          onChange={(headline) => onChange({ headline })} />
        <Field label="Email" value={profile.email} max={LIMITS.email} onChange={(email) => onChange({ email })} />
        <Field label="Phone" value={profile.phone} max={LIMITS.phone} onChange={(phone) => onChange({ phone })} />
        <Field label="Location" placeholder="Bandung, Indonesia" value={profile.location} max={LIMITS.location}
          onChange={(location) => onChange({ location })} />
      </div>
      <div className="space-y-2">
        {profile.links.map((link, index) => (
          <div key={index} className="flex items-end gap-2">
            <Field className="flex-1" label={`Link ${index + 1}`} placeholder="linkedin.com/in/your-name" value={link}
              max={LIMITS.link} onChange={(value) => setLink(index, value)} />
            <Button variant="ghost" size="sm" aria-label={`Remove link ${index + 1}`}
              onClick={() => onChange({ links: profile.links.filter((_, i) => i !== index) })}>
              Remove
            </Button>
          </div>
        ))}
        {profile.links.length < LIMITS.links && (
          <Button variant="outline" size="sm" onClick={() => onChange({ links: [...profile.links, ""] })}>
            Add link
          </Button>
        )}
      </div>
    </Card>
  );
}

function SectionCard({
  section,
  first,
  last,
  onChange,
  onMove,
  onRemove,
}: {
  section: CvSection;
  first: boolean;
  last: boolean;
  onChange: (update: (section: CvSection) => CvSection) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const name = section.title || KIND_INFO[section.kind].title;
  const info = KIND_INFO[section.kind];
  const setItem = (id: string, update: Partial<CvItem>) =>
    onChange((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? { ...i, ...update } : i)) }));

  return (
    <Card muted={section.hidden}>
      <div className="flex flex-wrap items-end gap-2">
        <Field className="min-w-40 flex-1" label="Section title" value={section.title} max={LIMITS.sectionTitle}
          onChange={(title) => onChange((s) => ({ ...s, title }))} />
        <div className="flex flex-wrap gap-1">
          <Button variant="ghost" size="sm" disabled={first} aria-label={`Move ${name} up`} onClick={() => onMove(-1)}>↑</Button>
          <Button variant="ghost" size="sm" disabled={last} aria-label={`Move ${name} down`} onClick={() => onMove(1)}>↓</Button>
          <Button variant="ghost" size="sm" aria-pressed={section.hidden}
            onClick={() => onChange((s) => ({ ...s, hidden: !s.hidden }))}>
            {section.hidden ? "Show in PDF" : "Hide from PDF"}
          </Button>
          <Button variant="ghost" size="sm" aria-label={`Delete ${name}`} onClick={() => setConfirming(true)}>Delete</Button>
        </div>
      </div>

      {confirming && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          <span>Delete the {name} section and everything in it?</span>
          <Button variant="destructive" size="sm" onClick={onRemove}>Delete section</Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>Cancel</Button>
        </div>
      )}

      {section.kind === "summary" ? (
        <label className="grid gap-1.5 text-sm">
          <span className="font-medium">Summary text</span>
          <textarea
            value={section.text}
            maxLength={LIMITS.summary}
            rows={4}
            onChange={(event) => {
              const text = event.target.value;
              onChange((s) => ({ ...s, text }));
            }}
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
          />
          <span className="text-xs text-muted-foreground">{section.text.length} / {LIMITS.summary}</span>
        </label>
      ) : (
        <div className="space-y-4">
          {section.items.map((item, index) => (
            <ItemEditor
              key={item.id}
              kind={section.kind}
              item={item}
              number={index + 1}
              first={index === 0}
              last={index === section.items.length - 1}
              onChange={(update) => setItem(item.id, update)}
              onMove={(by) => onChange((s) => ({ ...s, items: move(s.items, index, by) }))}
              onRemove={() => onChange((s) => ({ ...s, items: s.items.filter((i) => i.id !== item.id) }))}
            />
          ))}
          {section.items.length < LIMITS.items && (
            <Button variant="outline" size="sm" onClick={() => onChange((s) => ({ ...s, items: [...s.items, newItem()] }))}>
              {info.add}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

function ItemEditor({
  kind,
  item,
  number,
  first,
  last,
  onChange,
  onMove,
  onRemove,
}: {
  kind: SectionKind;
  item: CvItem;
  number: number;
  first: boolean;
  last: boolean;
  onChange: (update: Partial<CvItem>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const info = KIND_INFO[kind];
  const name = `${info.itemTitle.toLowerCase()} ${number}`;
  const tools = (
    <div className="flex gap-1">
      <Button variant="ghost" size="sm" disabled={first} aria-label={`Move ${name} up`} onClick={() => onMove(-1)}>↑</Button>
      <Button variant="ghost" size="sm" disabled={last} aria-label={`Move ${name} down`} onClick={() => onMove(1)}>↓</Button>
      <Button variant="ghost" size="sm" aria-label={`Remove ${name}`} onClick={onRemove}>Remove</Button>
    </div>
  );

  if (kind === "skills") {
    return (
      <div className="flex flex-wrap items-end gap-2 border-t border-border pt-4 first:border-t-0 first:pt-0">
        <Field className="w-40" label="Group" placeholder="Languages" value={item.label} max={LIMITS.skillLabel}
          onChange={(label) => onChange({ label })} />
        <Field className="min-w-48 flex-1" label="Skills" placeholder="Java, SQL, Docker" value={item.value} max={LIMITS.line}
          onChange={(value) => onChange({ value })} />
        {tools}
      </div>
    );
  }

  const problem = dateProblem(item);
  const setBullet = (index: number, value: string) =>
    onChange({ bullets: item.bullets.map((b, i) => (i === index ? value : b)) });

  return (
    <div className="space-y-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-muted-foreground">{info.itemTitle} {number}</h4>
        {tools}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={info.itemTitle} value={item.title} max={LIMITS.itemTitle} onChange={(title) => onChange({ title })} />
        <Field label={info.itemOrg} value={item.org} max={LIMITS.itemOrg} onChange={(org) => onChange({ org })} />
        <Field label="Location" value={item.location} max={LIMITS.itemLocation} onChange={(location) => onChange({ location })} />
        <div className="grid grid-cols-2 gap-2">
          <Field label="Start" placeholder="2024-03" value={item.start} max={7} invalid={problem !== null}
            onChange={(start) => onChange({ start })} />
          <Field label="End" placeholder={item.current ? "Present" : "2025-01"} value={item.end} max={7}
            invalid={problem !== null} onChange={(end) => onChange({ end })} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={item.current} onChange={(event) => onChange({ current: event.target.checked, end: event.target.checked ? "" : item.end })} />
        Ongoing (shows as Present)
      </label>
      {problem && <p className="text-sm text-destructive">{problem}</p>}

      <div className="space-y-2">
        <span className="text-sm font-medium">Points</span>
        {item.bullets.map((bullet, index) => (
          <div key={index} className="flex items-center gap-2">
            <Input
              aria-label={`Point ${index + 1}`}
              value={bullet}
              maxLength={LIMITS.line}
              onChange={(event) => setBullet(index, event.target.value)}
            />
            <Button variant="ghost" size="sm" aria-label={`Remove point ${index + 1}`}
              onClick={() => onChange({ bullets: item.bullets.filter((_, i) => i !== index) })}>
              Remove
            </Button>
          </div>
        ))}
        {item.bullets.length < LIMITS.bullets && (
          <Button variant="outline" size="sm" onClick={() => onChange({ bullets: [...item.bullets, ""] })}>
            Add point
          </Button>
        )}
      </div>
    </div>
  );
}

function AddSection({ full, onAdd }: { full: boolean; onAdd: (kind: SectionKind) => void }) {
  const [kind, setKind] = useState<SectionKind>("projects");
  if (full) {
    return <p className="text-sm text-muted-foreground">A CV can have at most {LIMITS.sections} sections.</p>;
  }
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">New section</span>
        <select
          value={kind}
          onChange={(event) => setKind(event.target.value as SectionKind)}
          className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm dark:bg-input/30"
        >
          {SECTION_KINDS.map((k) => (
            <option key={k} value={k}>{k === "custom" ? "Other (your own title)" : KIND_INFO[k].title}</option>
          ))}
        </select>
      </label>
      <Button variant="outline" onClick={() => onAdd(kind)}>Add section</Button>
    </div>
  );
}
