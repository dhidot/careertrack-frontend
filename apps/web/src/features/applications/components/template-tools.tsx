"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import { createTemplate, listTemplates } from "../lib/career-client";
import { MAX_STEPS, type StepTemplate } from "../types";
import { selectClassName } from "./application-form";

type Props = {
  /** Current steps of the application, in order. */
  stepNames: string[];
  busy: boolean;
  /** Resolves true when the steps were added. */
  onApply: (templateId: string) => Promise<boolean>;
};

/** "Use template" and "Save as template", below the steps of an application. */
export function TemplateTools({ stepNames, busy, onApply }: Props) {
  const id = useId();
  const [mode, setMode] = useState<"closed" | "apply" | "save">("closed");
  const [templates, setTemplates] = useState<StepTemplate[] | null>(null);
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const locked = busy || working;
  const chosen = templates?.find((t) => t.id === selected);
  const tooMany = chosen ? stepNames.length + chosen.stepNames.length > MAX_STEPS : false;

  async function openApply() {
    setMode("apply");
    setMessage(null);
    setTemplates(null);
    setSelected("");
    const result = await listTemplates();
    if (result.ok) {
      setTemplates(result.data);
    } else if (result.kind === "unauthenticated") {
      navigateToLogin();
    } else {
      setMode("closed");
      setMessage({ text: result.message, error: true });
    }
  }

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      setMessage({ text: "Template name is required", error: true });
      return;
    }
    setWorking(true);
    setMessage(null);
    const result = await createTemplate({ name: trimmed, stepNames });
    setWorking(false);
    if (result.ok) {
      setMode("closed");
      setName("");
      setMessage({ text: `Saved as template "${result.data.name}".`, error: false });
    } else if (result.kind === "unauthenticated") {
      navigateToLogin();
    } else {
      setMessage({ text: result.message, error: true });
    }
  }

  const close = () => {
    setMode("closed");
    setMessage(null);
  };

  return (
    <div className="mt-4 space-y-3 border-t border-border pt-4">
      {mode === "closed" && (
        <div className="flex flex-wrap gap-2">
          {stepNames.length < MAX_STEPS && (
            <Button variant="outline" size="sm" disabled={locked} onClick={() => void openApply()}>
              Use template
            </Button>
          )}
          {stepNames.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              disabled={locked}
              onClick={() => {
                setMode("save");
                setMessage(null);
              }}
            >
              Save as template
            </Button>
          )}
        </div>
      )}

      {mode === "apply" && templates === null && <p className="text-sm text-muted-foreground">Loading templates…</p>}

      {mode === "apply" && templates?.length === 0 && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p className="text-muted-foreground">
            No templates yet.{" "}
            <Link href="/templates" className="text-primary underline-offset-4 hover:underline">
              Create one
            </Link>
          </p>
          <Button variant="ghost" size="sm" onClick={close}>
            Close
          </Button>
        </div>
      )}

      {mode === "apply" && templates && templates.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-select`}>Template</Label>
          <select
            id={`${id}-select`}
            value={selected}
            disabled={locked}
            onChange={(event) => setSelected(event.target.value)}
            className={selectClassName}
          >
            <option value="">Choose a template</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.stepNames.length})
              </option>
            ))}
          </select>
          {chosen && (
            <p className="text-sm wrap-anywhere text-muted-foreground">
              {tooMany
                ? `Too many steps: one application can have at most ${MAX_STEPS}.`
                : `Adds: ${chosen.stepNames.join(" → ")}`}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={locked || !chosen || tooMany}
              onClick={async () => {
                if (await onApply(selected)) close();
              }}
            >
              Add these steps
            </Button>
            <Button variant="ghost" size="sm" disabled={locked} onClick={close}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {mode === "save" && (
        <form
          noValidate
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Label htmlFor={`${id}-name`}>Template name</Label>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={100}
            autoComplete="off"
            placeholder="e.g. Bank process"
            onChange={(event) => setName(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">Saves the step names and their order, without dates or notes.</p>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={locked}>
              {working ? "Saving…" : "Save template"}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={locked} onClick={close}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {message && (
        <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "text-destructive" : "text-muted-foreground"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
