"use client";

const CHANNEL = "careertrack-session";
const SIGNED_OUT = "signed-out";

/** Tells the other tabs of this browser that the session is over. */
export function announceSignedOut(): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(SIGNED_OUT);
  channel.close();
}

/** Runs the callback when another tab signs out. Returns the cleanup. */
export function onSignedOutElsewhere(callback: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event) => {
    if (event.data === SIGNED_OUT) callback();
  };
  return () => channel.close();
}
