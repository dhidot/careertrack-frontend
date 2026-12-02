"use client";

type Outcome = "ok" | "unauthenticated" | "forbidden" | "unavailable";

async function send(path: string, method: "GET" | "POST"): Promise<Outcome> {
  try {
    const { status } = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
    });
    if (status === 200) return "ok";
    if (status === 401) return "unauthenticated";
    return status === 403 ? "forbidden" : "unavailable";
  } catch {
    return "unavailable";
  }
}

async function recover(): Promise<Outcome> {
  const current = await send("/api/v1/auth/me", "GET");
  if (current !== "unauthenticated") return current;
  const refreshed = await send("/api/v1/auth/refresh", "POST");
  return refreshed === "ok" ? send("/api/v1/auth/me", "GET") : refreshed;
}

let pending: Promise<Outcome> | null = null;

/**
 * Refresh tokens work once, so tabs take turns: the second tab then finds
 * the session the first one restored. One recovery at a time per tab.
 */
export function recoverSession(): Promise<Outcome> {
  if (pending) return pending;
  const run = async (): Promise<Outcome> =>
    navigator.locks
      ? await navigator.locks.request("careertrack-admin-session", recover)
      : recover();
  pending = run().finally(() => {
    pending = null;
  });
  return pending;
}

export async function signOut(): Promise<boolean> {
  return (await send("/api/v1/auth/logout", "POST")) === "ok";
}

/** Full page load, so the server reads the latest cookies. */
export function goTo(path: "/" | "/login") {
  window.location.replace(path);
}

/**
 * Not location.reload(): after following a link from another site, a
 * reload would still leave out the SameSite=Strict cookies.
 */
export function reloadPage() {
  window.location.replace(window.location.pathname + window.location.search);
}
