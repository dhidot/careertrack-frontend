/** @vitest-environment jsdom */

import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The sign-up form with the Cloudflare Turnstile box turned on.

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

type RenderOptions = {
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
  action: string;
  sitekey: string;
};

const fetchMock = vi.fn<typeof fetch>();
let widget: RenderOptions | null = null;
const resetMock = vi.fn();

function response(status: number, data: unknown): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => data } as Response;
}

async function loadForm() {
  // The site key is read when the module loads, so load it after setting the env.
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "1x00000000000000000000AA");
  return import("./register-form");
}

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Username"), "careertrackuser");
  await user.type(screen.getByLabelText("Email address"), "careertrack@example.com");
  await user.type(screen.getByLabelText("Password", { exact: true }), "Password123");
  await user.type(screen.getByLabelText("Confirm password"), "Password123");
  await user.click(screen.getByRole("checkbox", { name: /terms of service/i }));
}

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: /create account/i }));

beforeEach(() => {
  widget = null;
  fetchMock.mockReset();
  resetMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  window.turnstile = {
    render: (_element, options) => {
      widget = options as RenderOptions;
      return "widget-1";
    },
    reset: resetMock,
    remove: vi.fn(),
  };
});

afterEach(() => {
  cleanup();
  delete window.turnstile;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("RegisterForm with Turnstile", () => {
  it("shows the box for the register action", async () => {
    const { RegisterForm } = await loadForm();
    render(<RegisterForm />);

    await waitFor(() => expect(widget).not.toBeNull());
    expect(widget?.action).toBe("register");
    expect(widget?.sitekey).toBe("1x00000000000000000000AA");
  });

  it("waits for the check before sending anything", async () => {
    const { RegisterForm, CAPTCHA_WAIT } = await loadForm();
    const user = userEvent.setup();
    render(<RegisterForm />);
    await fillForm(user);

    await submit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(CAPTCHA_WAIT);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the token with the sign-up", async () => {
    const { RegisterForm } = await loadForm();
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(response(201, { code: "201" }));
    render(<RegisterForm />);
    await fillForm(user);
    await waitFor(() => expect(widget).not.toBeNull());

    act(() => widget!.callback("token-abc"));
    await submit(user);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.captchaToken).toBe("token-abc");
  });

  it("gets a new token after a failed sign-up", async () => {
    const { RegisterForm, CAPTCHA_WAIT } = await loadForm();
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(response(409, { message: "Email already registered" }));
    render(<RegisterForm />);
    await fillForm(user);
    await waitFor(() => expect(widget).not.toBeNull());

    act(() => widget!.callback("token-1"));
    await submit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Email already registered");
    expect(resetMock).toHaveBeenCalledWith("widget-1");

    // The old token is gone; the form waits for the new one.
    await submit(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(CAPTCHA_WAIT);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("explains when the box cannot load", async () => {
    const { RegisterForm, CAPTCHA_FAILED } = await loadForm();
    const user = userEvent.setup();
    render(<RegisterForm />);
    await fillForm(user);
    await waitFor(() => expect(widget).not.toBeNull());

    act(() => widget!["error-callback"]());
    await submit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(CAPTCHA_FAILED);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
