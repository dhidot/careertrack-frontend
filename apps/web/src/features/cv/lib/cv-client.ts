"use client";

import { z } from "zod";

import { getSession } from "@/features/auth/lib/session-client";

import { draftSchema, type CvDraft } from "./cv-draft";

const cvSchema = z.object({
  id: z.string().uuid(),
  fileName: z.string(),
  sizeBytes: z.number().int().positive(),
  uploadedAt: z.string(),
});

export type Cv = z.infer<typeof cvSchema>;

export type CvResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: "unauthenticated" | "stale" | "failed"; message: string };

const envelope = z.object({ message: z.string().optional(), data: z.unknown().optional() });

const SIGNED_OUT = {
  ok: false,
  kind: "unauthenticated",
  message: "Your session has ended. Please sign in again.",
} as const;

/** On 401, refreshes the session once and retries once. */
async function send(path: string, init: RequestInit): Promise<Response | "signed-out" | "offline"> {
  const request = () =>
    fetch(`/api/v1/career/${path}`, { ...init, credentials: "same-origin", cache: "no-store" });
  try {
    const response = await request();
    if (response.status !== 401) return response;
    const session = await getSession();
    if (session.status !== "authenticated") return "signed-out";
    const retried = await request();
    return retried.status === 401 ? "signed-out" : retried;
  } catch {
    return "offline";
  }
}

async function call<T>(
  path: string,
  init: RequestInit,
  read: (response: Response) => Promise<T | undefined>
): Promise<CvResult<T>> {
  const response = await send(path, init);
  if (response === "signed-out") return SIGNED_OUT;
  if (response === "offline") {
    return { ok: false, kind: "failed", message: "Unable to reach the server. Check your connection." };
  }
  if (response.ok) {
    const data = await read(response).catch(() => undefined);
    return data === undefined
      ? { ok: false, kind: "failed", message: "Unexpected response from the server" }
      : { ok: true, data };
  }
  const parsed = envelope.safeParse(await response.json().catch(() => null));
  return {
    ok: false,
    kind: response.status === 404 || response.status === 409 ? "stale" : "failed",
    message: (parsed.success && parsed.data.message) || "Something went wrong",
  };
}

async function readData<T>(response: Response, schema: z.ZodType<T>): Promise<T | undefined> {
  const parsed = envelope.safeParse(await response.json());
  const data = parsed.success ? schema.safeParse(parsed.data.data) : null;
  return data?.success ? data.data : undefined;
}

export function getCv(): Promise<CvResult<Cv | null>> {
  return call("cv", { method: "GET" }, (r) => readData(r, cvSchema.nullable()));
}

export function uploadCv(file: File): Promise<CvResult<Cv>> {
  return call(
    "cv/file",
    {
      method: "PUT",
      body: file,
      headers: { "Content-Type": "application/pdf", "X-File-Name": encodeName(file.name) },
    },
    (r) => readData(r, cvSchema)
  );
}

export function downloadCv(): Promise<CvResult<Blob>> {
  return call("cv/file", { method: "GET" }, (r) => r.blob());
}

/** `id` is the CV on screen, so a newer one is never deleted by mistake. */
export function deleteCv(id: string): Promise<CvResult<true>> {
  return call(`cv?id=${encodeURIComponent(id)}`, { method: "DELETE" }, async () => true as const);
}

const draftResponseSchema = z.object({ content: draftSchema, revision: z.number().int().positive(), updatedAt: z.string() });
const savedSchema = z.object({ revision: z.number().int().positive(), updatedAt: z.string() });

export type CvDraftState = z.infer<typeof draftResponseSchema>;

export function getCvDraft(): Promise<CvResult<CvDraftState | null>> {
  return call("cv/draft", { method: "GET" }, (r) => readData(r, draftResponseSchema.nullable()));
}

/** `revision` is the last one the server returned, or 0 for the first save. 409 comes back as "stale". */
export function saveCvDraft(revision: number, content: CvDraft): Promise<CvResult<{ revision: number; updatedAt: string }>> {
  return call(
    "cv/draft",
    { method: "PUT", body: JSON.stringify({ revision, content }), headers: { "Content-Type": "application/json" } },
    (r) => readData(r, savedSchema)
  );
}

/** encodeURIComponent throws on broken Unicode, which file names can contain. */
function encodeName(name: string): string {
  try {
    return encodeURIComponent([...name].slice(0, 120).join(""));
  } catch {
    return "";
  }
}
