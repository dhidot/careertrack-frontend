import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { config, proxy } from "./proxy";

function visit(cookie?: string) {
  return proxy(
    new NextRequest("https://careertrack.example/", {
      headers: cookie ? { cookie } : {},
    })
  );
}

describe("proxy on /", () => {
  it("only runs on the bare domain", () => {
    expect(config.matcher).toBe("/");
  });

  it("lets a visitor without a session see the landing page", () => {
    const response = visit();

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each([
    "careertrack_access=header.payload.signature",
    "careertrack_refresh=opaque-refresh-token",
    "careertrack_access=a.b.c; careertrack_refresh=r",
  ])("sends a signed-in visitor to the dashboard (%s)", (cookie) => {
    const response = visit(cookie);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://careertrack.example/dashboard"
    );
  });

  it("ignores unrelated cookies", () => {
    const response = visit("theme=dark; careertrack_other=1");

    expect(response.headers.get("location")).toBeNull();
  });
});
