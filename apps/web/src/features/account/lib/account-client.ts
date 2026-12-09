"use client";

import { getSession } from "@/features/auth/lib/session-client";

export type AccountResult =
  | { ok: true }
  | { ok: false; kind: "unauthenticated" | "invalid" | "failed"; message: string };

function messageOf(body: unknown, fallback: string): string {
  return typeof body === "object" &&
    body !== null &&
    "message" in body &&
    typeof body.message === "string"
    ? body.message
    : fallback;
}

/** On 401 the access token has probably expired: refresh once, then retry once. */
async function send(url: string, init: RequestInit): Promise<Response> {
  const run = () => fetch(url, { ...init, credentials: "same-origin", cache: "no-store" });
  const response = await run();
  if (response.status !== 401) {
    return response;
  }
  const session = await getSession();
  return session.status === "authenticated" ? run() : response;
}

/** Downloads all of the user's data as a JSON file. */
export async function downloadMyData(): Promise<AccountResult> {
  let response: Response;
  try {
    response = await send("/api/v1/account/export", { headers: { Accept: "application/json" } });
  } catch {
    return { ok: false, kind: "failed", message: "Unable to reach the server. Check your connection." };
  }

  const body: unknown = await response.json().catch(() => null);

  if (response.status === 401) {
    return { ok: false, kind: "unauthenticated", message: "Your session has ended. Please sign in again." };
  }
  if (!response.ok || typeof body !== "object" || body === null || !("data" in body)) {
    return { ok: false, kind: "failed", message: messageOf(body, "We could not collect your data. Please try again.") };
  }

  const file = new Blob([JSON.stringify(body.data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `careertrack-data-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}

/** Deletes the account for good. The password is checked by Auth Service. */
export async function deleteAccount(password: string): Promise<AccountResult> {
  let response: Response;
  try {
    response = await send("/api/v1/account/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ password }),
    });
  } catch {
    return { ok: false, kind: "failed", message: "Unable to reach the server. Your account was not deleted." };
  }

  if (response.ok) {
    return { ok: true };
  }

  const body: unknown = await response.json().catch(() => null);
  if (response.status === 401) {
    return { ok: false, kind: "unauthenticated", message: "Your session has ended. Please sign in again." };
  }
  if (response.status === 400) {
    return { ok: false, kind: "invalid", message: messageOf(body, "Please check your password.") };
  }
  return { ok: false, kind: "failed", message: messageOf(body, "Your account was not deleted. Please try again.") };
}
