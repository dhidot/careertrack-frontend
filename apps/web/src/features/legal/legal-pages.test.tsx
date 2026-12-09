/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";

import { LEGAL_CONTACT } from "./terms-version";

describe("legal pages", () => {
  // Unmount before jsdom closes. Otherwise React may still run work
  // after "window" is gone and Vitest reports "window is not defined".
  afterEach(() => {
    cleanup();
  });

  it("privacy policy names the contact address and where data is kept", () => {
    render(<PrivacyPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeInTheDocument();
    expect(screen.getByText("Last updated: 5 December 2026")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: LEGAL_CONTACT })[0]).toHaveAttribute(
      "href",
      `mailto:${LEGAL_CONTACT}`,
    );
    expect(screen.getByRole("heading", { name: "4. Where your data is kept" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "7. Your rights" })).toBeInTheDocument();
  });

  it("terms link back to the privacy policy", () => {
    render(<TermsPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Privacy Policy" })[0]).toHaveAttribute("href", "/privacy");
  });
});
