import "@testing-library/jest-dom/vitest";

// Tests must not depend on the machine that runs them. Vercel builds with the
// real Turnstile key set, which would turn the CAPTCHA box on in every form
// test. Tests that need the box set the key themselves.
delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
