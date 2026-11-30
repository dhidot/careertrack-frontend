/** @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";

import { useRefetchOnFocus } from "./use-refetch-on-focus";

function comeBack() {
  window.dispatchEvent(new Event("focus"));
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useRefetchOnFocus", () => {
  it("refetches when the user returns, at most once per 5 seconds", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T08:00:00Z"));
    const refetch = vi.fn();
    renderHook(() => useRefetchOnFocus(refetch, false));

    comeBack();
    comeBack();
    expect(refetch).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-11-30T08:00:06Z"));
    comeBack();
    expect(refetch).toHaveBeenCalledTimes(2);
  });

  it("does not refetch while paused (an edit form is open)", () => {
    const refetch = vi.fn();
    const { rerender } = renderHook(({ paused }) => useRefetchOnFocus(refetch, paused), {
      initialProps: { paused: true },
    });

    comeBack();
    expect(refetch).not.toHaveBeenCalled();

    rerender({ paused: false });
    comeBack();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("stops listening after unmount", () => {
    const refetch = vi.fn();
    const { unmount } = renderHook(() => useRefetchOnFocus(refetch, false));
    unmount();

    comeBack();
    expect(refetch).not.toHaveBeenCalled();
  });
});
