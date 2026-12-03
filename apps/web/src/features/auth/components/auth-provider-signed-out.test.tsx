// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(async () => ({ status: "unavailable" })),
  navigateToLogin: vi.fn(),
  stop: vi.fn(),
  onSignedOutElsewhere: vi.fn<(callback: () => void) => () => void>(),
}));
vi.mock("../lib/session-client", () => mocks);
vi.mock("../lib/session-navigation", () => mocks);
vi.mock("../lib/session-sync", () => mocks);

import { AuthProvider } from "./auth-provider";

afterEach(cleanup);

it("goes to the login page when another tab signs out", () => {
  mocks.onSignedOutElsewhere.mockReturnValue(mocks.stop);
  const { unmount } = render(<AuthProvider>isi</AuthProvider>);
  expect(mocks.navigateToLogin).not.toHaveBeenCalled();
  mocks.onSignedOutElsewhere.mock.calls[0][0]();
  expect(mocks.navigateToLogin).toHaveBeenCalledTimes(1);
  unmount();
  expect(mocks.stop).toHaveBeenCalled();
});
