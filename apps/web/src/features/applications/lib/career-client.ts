"use client";

import { z } from "zod";

import { getSession } from "@/features/auth/lib/session-client";

import {
  applicationDetailSchema,
  applicationSummarySchema,
  boardSchema,
  calendarSchema,
  dashboardSchema,
  noteSchema,
  pageSchema,
  stepSchema,
  stepTemplateSchema,
  timelineEntrySchema,
  type ApplicationDetail,
  type ApplicationPage,
  type Board,
  type CalendarData,
  type DashboardData,
  type ApplicationStatus,
  type Note,
  type Step,
  type StepState,
  type StepTemplate,
  type TimelineEntry,
  type WorkMode,
} from "../types";

/**
 * Result of a call. `fieldErrors` holds per-field messages on a 400
 * validation error; `conflict` means the record changed elsewhere (409).
 */
export type CareerResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      kind:
        | "unauthenticated"
        | "not-found"
        | "step-not-found"
        | "note-not-found"
        | "template-not-found"
        | "conflict"
        | "invalid"
        | "rate-limited"
        | "unavailable";
      message: string;
      fieldErrors?: Record<string, string>;
    };

const envelope = z.object({
  code: z.string(),
  message: z.string().optional(),
  data: z.unknown().optional(),
});

const BASE = "/api/v1/career";

async function send(path: string, init: RequestInit): Promise<Response> {
  return fetch(`${BASE}/${path}`, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    headers: init.body
      ? { "Content-Type": "application/json", Accept: "application/json" }
      : { Accept: "application/json" },
  });
}

/**
 * Calls the BFF. On 401 the access token has probably expired: refresh
 * once through the shared single-flight coordinator, then retry once.
 */
async function call<T>(
  path: string,
  init: RequestInit,
  schema: z.ZodType<T>
): Promise<CareerResult<T>> {
  let response: Response;

  try {
    response = await send(path, init);

    if (response.status === 401) {
      const session = await getSession();
      if (session.status !== "authenticated") {
        return { ok: false, kind: "unauthenticated", message: "Your session has ended. Please sign in again." };
      }
      response = await send(path, init);
    }
  } catch {
    return { ok: false, kind: "unavailable", message: "Unable to reach the server. Check your connection." };
  }

  const raw: unknown = await response.json().catch(() => null);
  const parsed = envelope.safeParse(raw);
  const message = parsed.success && parsed.data.message ? parsed.data.message : "Something went wrong";

  if (response.ok) {
    const data = parsed.success ? schema.safeParse(parsed.data.data) : null;
    return data?.success
      ? { ok: true, data: data.data }
      : { ok: false, kind: "unavailable", message: "Unexpected response from the server" };
  }

  switch (response.status) {
    case 400: {
      const fields = z.record(z.string(), z.string()).safeParse(parsed.success ? parsed.data.data : null);
      return { ok: false, kind: "invalid", message, fieldErrors: fields.success ? fields.data : undefined };
    }
    case 401:
      return { ok: false, kind: "unauthenticated", message: "Your session has ended. Please sign in again." };
    case 404:
      if (message === "Note not found") {
        return { ok: false, kind: "note-not-found", message: "This note no longer exists. Reload to see the latest notes." };
      }
      if (message === "Template not found") {
        return { ok: false, kind: "template-not-found", message: "This template no longer exists. Choose another one or reload." };
      }
      return message === "Step not found"
        ? { ok: false, kind: "step-not-found", message: "This step no longer exists. Reload to see the latest steps." }
        : { ok: false, kind: "not-found", message: "Application not found" };
    case 409:
      return { ok: false, kind: "conflict", message };
    case 429:
      return { ok: false, kind: "rate-limited", message: "Too many requests. Please wait a moment." };
    default:
      return { ok: false, kind: "unavailable", message: "Service is temporarily unavailable. Please try again." };
  }
}

// ------------------------------------------------------------------
// API
// ------------------------------------------------------------------

export type ListFilters = {
  archived?: boolean;
  status?: ApplicationStatus | null;
  q?: string;
  page?: number;
  size?: number;
};

export function listApplications(filters: ListFilters = {}): Promise<CareerResult<ApplicationPage>> {
  const params = new URLSearchParams();
  if (filters.archived) params.set("archived", "true");
  if (filters.status) params.set("status", filters.status);
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  params.set("page", String(filters.page ?? 0));
  params.set("size", String(filters.size ?? 20));

  return call(`applications?${params}`, { method: "GET" }, pageSchema(applicationSummarySchema));
}

/** Overview page numbers (pipeline, rates, agenda, recent activity). */
export function getDashboard(): Promise<CareerResult<DashboardData>> {
  return call("dashboard", { method: "GET" }, dashboardSchema);
}

/** Scheduled steps of active applications; `until` is not included. */
export function getCalendar(from: Date, until: Date): Promise<CareerResult<CalendarData>> {
  const params = new URLSearchParams({ from: from.toISOString(), until: until.toISOString() });
  return call(`calendar?${params}`, { method: "GET" }, calendarSchema);
}

/** Kanban board of active applications: seven status columns. */
export function getBoard(perColumn = 50): Promise<CareerResult<Board>> {
  return call(`applications/board?perColumn=${perColumn}`, { method: "GET" }, boardSchema);
}

export type ApplicationInput = {
  companyName: string;
  positionTitle: string;
  jobUrl: string | null;
  location: string | null;
  workMode: WorkMode | null;
  appliedAt: string | null;
};

export function createApplication(
  input: ApplicationInput & { status: ApplicationStatus; templateId?: string }
): Promise<CareerResult<ApplicationDetail>> {
  return call("applications", { method: "POST", body: JSON.stringify(input) }, applicationDetailSchema);
}

export function getApplication(id: string): Promise<CareerResult<ApplicationDetail>> {
  return call(`applications/${encodeURIComponent(id)}`, { method: "GET" }, applicationDetailSchema);
}

export function updateApplication(
  id: string,
  version: number,
  input: ApplicationInput
): Promise<CareerResult<ApplicationDetail>> {
  return call(
    `applications/${encodeURIComponent(id)}`,
    { method: "PUT", body: JSON.stringify({ version, ...input }) },
    applicationDetailSchema
  );
}

export function changeStatus(
  id: string,
  version: number,
  status: ApplicationStatus
): Promise<CareerResult<ApplicationDetail>> {
  return call(
    `applications/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body: JSON.stringify({ version, status }) },
    applicationDetailSchema
  );
}

export function setArchived(
  id: string,
  version: number,
  archived: boolean
): Promise<CareerResult<ApplicationDetail>> {
  return call(
    `applications/${encodeURIComponent(id)}/archive`,
    { method: "POST", body: JSON.stringify({ version, archived }) },
    applicationDetailSchema
  );
}

export function getTimeline(id: string): Promise<CareerResult<TimelineEntry[]>> {
  return call(`applications/${encodeURIComponent(id)}/timeline`, { method: "GET" }, z.array(timelineEntrySchema));
}

// ------------------------------------------------------------------
// Steps
// ------------------------------------------------------------------

export type StepInput = {
  name: string;
  state: StepState;
  scheduledAt: string | null;
  location: string | null;
  note: string | null;
};

function stepsPath(applicationId: string): string {
  return `applications/${encodeURIComponent(applicationId)}/steps`;
}

export function listSteps(applicationId: string): Promise<CareerResult<Step[]>> {
  return call(stepsPath(applicationId), { method: "GET" }, z.array(stepSchema));
}

export function addStep(applicationId: string, input: StepInput): Promise<CareerResult<Step>> {
  return call(stepsPath(applicationId), { method: "POST", body: JSON.stringify(input) }, stepSchema);
}

export function updateStep(
  applicationId: string,
  stepId: string,
  version: number,
  input: StepInput
): Promise<CareerResult<Step>> {
  return call(
    `${stepsPath(applicationId)}/${encodeURIComponent(stepId)}`,
    { method: "PUT", body: JSON.stringify({ version, ...input }) },
    stepSchema
  );
}

export function removeStep(applicationId: string, stepId: string, version: number): Promise<CareerResult<null>> {
  return call(
    `${stepsPath(applicationId)}/${encodeURIComponent(stepId)}?version=${version}`,
    { method: "DELETE" },
    z.null().optional().transform(() => null)
  );
}

/** Must list every current step; a stale list is rejected with 409. */
export function reorderSteps(applicationId: string, stepIds: string[]): Promise<CareerResult<Step[]>> {
  return call(
    `${stepsPath(applicationId)}/order`,
    { method: "PUT", body: JSON.stringify({ stepIds }) },
    z.array(stepSchema)
  );
}

// ------------------------------------------------------------------
// Notes
// ------------------------------------------------------------------

function notesPath(applicationId: string): string {
  return `applications/${encodeURIComponent(applicationId)}/notes`;
}

/** Newest first. */
export function listNotes(applicationId: string): Promise<CareerResult<Note[]>> {
  return call(notesPath(applicationId), { method: "GET" }, z.array(noteSchema));
}

export function addNote(applicationId: string, body: string): Promise<CareerResult<Note>> {
  return call(notesPath(applicationId), { method: "POST", body: JSON.stringify({ body }) }, noteSchema);
}

export function updateNote(
  applicationId: string,
  noteId: string,
  version: number,
  body: string
): Promise<CareerResult<Note>> {
  return call(
    `${notesPath(applicationId)}/${encodeURIComponent(noteId)}`,
    { method: "PUT", body: JSON.stringify({ version, body }) },
    noteSchema
  );
}

export function removeNote(applicationId: string, noteId: string, version: number): Promise<CareerResult<null>> {
  return call(
    `${notesPath(applicationId)}/${encodeURIComponent(noteId)}?version=${version}`,
    { method: "DELETE" },
    z.null().optional().transform(() => null)
  );
}

// ------------------------------------------------------------------
// Step templates
// ------------------------------------------------------------------

export type StepTemplateInput = { name: string; stepNames: string[] };

/** Sorted by name. */
export function listTemplates(): Promise<CareerResult<StepTemplate[]>> {
  return call("step-templates", { method: "GET" }, z.array(stepTemplateSchema));
}

export function createTemplate(input: StepTemplateInput): Promise<CareerResult<StepTemplate>> {
  return call("step-templates", { method: "POST", body: JSON.stringify(input) }, stepTemplateSchema);
}

export function updateTemplate(
  id: string,
  version: number,
  input: StepTemplateInput
): Promise<CareerResult<StepTemplate>> {
  return call(
    `step-templates/${encodeURIComponent(id)}`,
    { method: "PUT", body: JSON.stringify({ version, ...input }) },
    stepTemplateSchema
  );
}

export function removeTemplate(id: string, version: number): Promise<CareerResult<null>> {
  return call(
    `step-templates/${encodeURIComponent(id)}?version=${version}`,
    { method: "DELETE" },
    z.null().optional().transform(() => null)
  );
}

/** Copies the template's steps to the end; returns all steps. */
export function applyTemplate(applicationId: string, templateId: string): Promise<CareerResult<Step[]>> {
  return call(
    `${stepsPath(applicationId)}/from-template`,
    { method: "POST", body: JSON.stringify({ templateId }) },
    z.array(stepSchema)
  );
}
