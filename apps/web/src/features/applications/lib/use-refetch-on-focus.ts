"use client";

import { useEffect, useRef } from "react";

const MIN_INTERVAL_MS = 5_000;

/**
 * Calls `refetch` when the user comes back to the tab or window (e.g. after
 * updating a step on their phone). Skipped while `paused` is true, so an open
 * edit form never gets the record (and its version) swapped underneath it,
 * which would let a save silently overwrite a newer change.
 */
export function useRefetchOnFocus(refetch: () => void, paused: boolean): void {
  const refetchRef = useRef(refetch);
  const pausedRef = useRef(paused);
  const lastRun = useRef(0);

  useEffect(() => {
    refetchRef.current = refetch;
    pausedRef.current = paused;
  });

  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState !== "visible" || pausedRef.current) return;
      const now = Date.now();
      if (now - lastRun.current < MIN_INTERVAL_MS) return;
      lastRun.current = now;
      refetchRef.current();
    };

    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, []);
}
