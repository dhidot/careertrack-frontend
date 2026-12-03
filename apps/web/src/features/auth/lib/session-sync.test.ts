import { afterEach, expect, it, vi } from "vitest";

import { signOut } from "./session-client";
import { announceSignedOut, onSignedOutElsewhere } from "./session-sync";

const pause = () => new Promise((resolve) => setTimeout(resolve, 50));
let stop = () => {};

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

it("tells other tabs, until they stop listening", async () => {
  const heard = vi.fn();
  stop = onSignedOutElsewhere(heard);
  announceSignedOut();
  await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(1));
  stop();
  announceSignedOut();
  await pause();
  expect(heard).toHaveBeenCalledTimes(1);
});

it.each([
  [200, 1],
  [503, 0],
  [429, 0],
])("sign out with status %i announces %i times", async (status, times) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status })));
  const heard = vi.fn();
  stop = onSignedOutElsewhere(heard);
  await signOut("current");
  await pause();
  expect(heard).toHaveBeenCalledTimes(times);
});

it("ignores other messages", async () => {
  const heard = vi.fn();
  stop = onSignedOutElsewhere(heard);
  const channel = new BroadcastChannel("careertrack-session");
  channel.postMessage("hello");
  await pause();
  channel.close();
  expect(heard).not.toHaveBeenCalled();
});

it("does nothing in browsers without BroadcastChannel", () => {
  vi.stubGlobal("BroadcastChannel", undefined);
  expect(() => announceSignedOut()).not.toThrow();
  expect(() => onSignedOutElsewhere(() => {})()).not.toThrow();
});
