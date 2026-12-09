/** @vitest-environment jsdom */
/** @vitest-environment-options {"url":"http://localhost:3000/reset-password"} */

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { INVALID_RESET_LINK } from "../schemas/password-reset-schema";
import { ForgotPasswordForm } from "./forgot-password-form";
import { ResetPasswordForm } from "./reset-password-form";

const { replaceMock } = vi.hoisted(() => ({ replaceMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

const fetchMock = vi.fn<typeof fetch>();
const TOKEN = "B".repeat(43);

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fillPasswords(password: string, confirm = password) {
  fireEvent.input(screen.getByLabelText("New password"), { target: { value: password } });
  fireEvent.input(screen.getByLabelText("Confirm new password"), { target: { value: confirm } });
  fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/reset-password");
});

describe("ForgotPasswordForm", () => {
  it("sends the email and shows the same message whatever the answer", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { code: "200" }));
    render(<ForgotPasswordForm />);

    fireEvent.input(screen.getByLabelText("Email address"), { target: { value: "jane@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByText("Check your email")).toBeInTheDocument();
    expect(screen.getByText(/works for 30 minutes/)).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/v1/auth/forgot-password");
    expect(init?.body).toBe(JSON.stringify({ email: "jane@example.com" }));
  });

  it("checks the email before sending", async () => {
    render(<ForgotPasswordForm />);
    fireEvent.input(screen.getByLabelText("Email address"), { target: { value: "nope" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByText("Please enter a valid email address")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the server's message on 429", async () => {
    fetchMock.mockResolvedValueOnce(json(429, { message: "Too many requests. Please wait a minute and try again." }));
    render(<ForgotPasswordForm />);
    fireEvent.input(screen.getByLabelText("Email address"), { target: { value: "jane@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByText(/Too many requests/)).toBeInTheDocument();
  });
});

describe("ResetPasswordForm", () => {
  it("takes the token from the link, removes it from the address bar, and resets", async () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);
    fetchMock.mockResolvedValueOnce(json(200, { code: "200" }));
    render(<ResetPasswordForm />);

    expect(await screen.findByLabelText("New password")).toBeInTheDocument();
    expect(window.location.hash).toBe("");

    fillPasswords("Brightmoon2026");

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login?reset=1"));
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/v1/auth/reset-password");
    expect(init?.body).toBe(JSON.stringify({ token: TOKEN, newPassword: "Brightmoon2026" }));
  });

  it("explains a missing or broken link and offers a new one", async () => {
    window.history.replaceState(null, "", "/reset-password#token=short");
    render(<ResetPasswordForm />);

    expect(await screen.findByText("This link can't be used")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get a new link" })).toHaveAttribute("href", "/forgot-password");
    expect(window.location.hash).toBe("");
  });

  it("checks that both passwords match before sending", async () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);
    render(<ResetPasswordForm />);
    await screen.findByLabelText("New password");

    fillPasswords("Brightmoon2026", "Brightmoon2027");

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows why Auth refused the password and keeps the form", async () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);
    const message = "This password is too common. Please choose a different one.";
    fetchMock.mockResolvedValueOnce(json(400, { message }));
    render(<ResetPasswordForm />);
    await screen.findByLabelText("New password");

    fillPasswords("Password123");

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText("New password")).toBeInTheDocument();
  });

  it("switches to the new-link screen when Auth says the link expired", async () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);
    fetchMock.mockResolvedValueOnce(json(400, { message: INVALID_RESET_LINK }));
    render(<ResetPasswordForm />);
    await screen.findByLabelText("New password");

    fillPasswords("Brightmoon2026");

    expect(await screen.findByText("This link can't be used")).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
  });
});
