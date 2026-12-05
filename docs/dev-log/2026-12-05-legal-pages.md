# 2026-12-05 — Privacy Policy, Terms, and consent at sign-up

## What changed
- New public pages: `/privacy` and `/terms` (English, plain words). Links in the landing footer and the auth layout footer.
- Sign-up form has a required checkbox: "I agree to the Terms of Service and the Privacy Policy, including storing my data outside Indonesia." Without it the form shows an error and sends nothing.
- The form sends `termsVersion` (`TERMS_VERSION = "2026-12-05"` in `features/legal/terms-version.ts`). The BFF only accepts the current version, so an old cached form cannot sign someone up under old terms.

## Why
CareerTrack stores personal data (email, job applications, CVs). Indonesia's Personal Data Protection Law (UU 27/2022) asks for:
- a clear explanation of what is stored, why, where, and for how long;
- consent before storing it, including consent to store it outside Indonesia;
- a way for users to see, fix and delete their data.

## What the policy says (all checked against the code)
| Topic | Fact |
|---|---|
| Operator | Chandra Nugrahanindhito, individual, Indonesia |
| Contact | privacy@careertrack.dev (Name.com email forwarding) |
| Stored | account, applications/steps/notes/templates, CV draft + PDF, sign-in sessions (IP, device), hashed failed-login counter, consent record, server logs |
| Not used | ads, tracking, analytics |
| Where | AWS Sydney (servers, database, backups, email), Cloudflare R2 (CV), Vercel (website), Name.com (mail forwarding) |
| Backups | deleted after 30 days (S3 lifecycle rule) |
| Cookies | only `careertrack_access` and `careertrack_refresh` (httpOnly); theme and sidebar in local storage |
| Rights | ask by email; reply within 3 working days; in-app export/delete "coming soon" |

## When the policy changes
Change the text, then change `TERMS_VERSION`. New sign-ups must agree to the new version. Existing users must be told by email or in the app.

## Order of deploy (important)
Auth Service rejects JSON fields it does not know, so the old Auth Service would refuse the new `termsVersion` field.
1. **Auth Service PR first** (`feat/terms-consent`). For a few minutes the old form gets `400`.
2. **Then this PR.** Sign-up works again, now with consent stored.

## Tests
- Schema: checkbox required; BFF rejects a missing or old `termsVersion`.
- Form: does not submit without the checkbox; links point to `/terms` and `/privacy`; payload includes `termsVersion`.
- Pages render with the contact address and key sections.
- All 412 tests pass. Typecheck, lint and build are clean.

## Not legal advice
This text was written to match how the system really works. Before a big public launch, it is worth asking someone who knows UU PDP to read it.
