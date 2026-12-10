import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, Section } from "@/features/legal/components/legal-page";
import { LEGAL_CONTACT, OPERATOR } from "@/features/legal/terms-version";

export const metadata: Metadata = {
  title: "Privacy Policy · CareerTrack",
  description: "What CareerTrack stores about you, where it is kept, and how to get it or delete it.",
};

const mail = `mailto:${LEGAL_CONTACT}`;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          CareerTrack helps you keep track of your job applications. To do that, it has to store some
          information about you. This page explains, in plain words, what we store, why, where it is kept,
          and what you can ask us to do with it. It follows Indonesia&apos;s Personal Data Protection Law
          (UU No. 27 Tahun 2022).
        </p>
      }
    >
      <Section id="who" title="1. Who is responsible">
        <p>
          CareerTrack is run by {OPERATOR}, an individual based in Indonesia (&quot;we&quot;). We decide how
          your data is used and we are responsible for it.
        </p>
        <p>
          Questions or requests: <a href={mail}>{LEGAL_CONTACT}</a>
        </p>
      </Section>

      <Section id="what" title="2. What we store">
        <ul>
          <li>
            <strong>Your account:</strong> username, email address, and your password. We never store the
            password itself, only a one-way scrambled version (a BCrypt hash) that cannot be turned back into
            the password.
          </li>
          <li>
            <strong>What you put into CareerTrack:</strong> applications (company, position, status, dates,
            links), recruitment steps, notes, schedules, step templates, your CV draft, and the CV file (PDF)
            you upload.
          </li>
          <li>
            <strong>Sign-in sessions:</strong> for each device you sign in on, the IP address, browser or
            device name, and when the session was last used. This lets us keep you signed in and spot
            suspicious sign-ins.
          </li>
          <li>
            <strong>Failed sign-in counter:</strong> to slow down password guessing, we count failed sign-ins
            per email address. We store a scrambled version of the email (a hash), not the email itself, and
            reset the count after a short time.
          </li>
          <li>
            <strong>Proof of agreement:</strong> the date you agreed to this policy and the Terms, and which
            version you agreed to.
          </li>
          <li>
            <strong>Technical logs:</strong> our servers record requests (time, address requested, result,
            IP address) so we can keep the service running and fix problems.
          </li>
        </ul>
        <p>
          We do <strong>not</strong> use advertising, tracking pixels, or analytics tools, and we do not sell
          or rent your data to anyone.
        </p>
      </Section>

      <Section id="why" title="3. Why we use it">
        <ul>
          <li>To run your account and show you your own data.</li>
          <li>To send emails you need, such as the email that confirms your address.</li>
          <li>To keep the service safe: stop password guessing, abuse, and attacks.</li>
          <li>To fix problems and keep backups so data is not lost.</li>
          <li>To meet legal duties, if a law requires it.</li>
        </ul>
        <p>
          The legal basis is your consent, which you give when you create an account, and our need to provide
          the service you asked for. You can withdraw consent at any time by deleting your account (see
          section 7).
        </p>
      </Section>

      <Section id="where" title="4. Where your data is kept">
        <p>We use these services to run CareerTrack. They only process data for us, under our instructions.</p>
        <ul>
          <li>
            <strong>Amazon Web Services (AWS), Sydney, Australia:</strong> the servers and the database that
            hold your account and application data, daily backups, and the service that sends our emails.
          </li>
          <li>
            <strong>Cloudflare R2:</strong> the CV file you upload. It is stored privately and can only be
            opened through your signed-in account.
          </li>
          <li>
            <strong>Cloudflare Turnstile:</strong> checks that a person, not a bot, is creating an account.
            It looks at technical signals from your browser and your IP address when you open the sign-up
            page. It does not use advertising cookies.
          </li>
          <li>
            <strong>Vercel:</strong> hosts the website you use. Your browser&apos;s requests pass through it.
          </li>
          <li>
            <strong>Name.com:</strong> forwards messages sent to {LEGAL_CONTACT} to our inbox.
          </li>
        </ul>
        <p>
          This means your data is stored outside Indonesia. We chose providers that protect data with
          encryption and strict access controls.
        </p>
      </Section>

      <Section id="how-long" title="5. How long we keep it">
        <ul>
          <li>Account and application data: until you delete your account.</li>
          <li>Backups: up to 30 days. After that, old backups are deleted automatically.</li>
          <li>Failed sign-in counter: reset after a short time window.</li>
        </ul>
        <p>
          When you delete your account, we delete your data from the live system. Copies inside backups
          disappear when those backups expire, within 30 days.
        </p>
      </Section>

      <Section id="security" title="6. How we protect it">
        <ul>
          <li>All traffic is encrypted (HTTPS).</li>
          <li>Passwords are stored only as BCrypt hashes.</li>
          <li>Each request is checked so you can only reach your own data.</li>
          <li>CV files are kept in private storage, never on a public link.</li>
          <li>Backups are encrypted and cannot be deleted from the server.</li>
          <li>Admin access needs two-factor authentication.</li>
        </ul>
        <p>
          We only look at your data when we must: to fix a problem you reported, to stop abuse, or when the
          law requires it. If a data breach affects you, we will tell you by email within 3 × 24 hours of
          finding out, as the law requires.
        </p>
      </Section>

      <Section id="rights" title="7. Your rights">
        <p>You can ask us to:</p>
        <ul>
          <li>tell you what data we hold about you and give you a copy;</li>
          <li>correct data that is wrong;</li>
          <li>delete your account and all its data;</li>
          <li>stop using your data (withdraw consent).</li>
        </ul>
        <p>
          Send the request to <a href={mail}>{LEGAL_CONTACT}</a> from the email address of your account, so we
          know it is really you. We reply within 3 working days. You can also do two of these yourself, on
          the Account settings page: download a copy of your data, and delete your account.
        </p>
        <p>
          If you are not happy with our answer, you can complain to the Indonesian data protection authority.
        </p>
      </Section>

      <Section id="cookies" title="8. Cookies and local storage">
        <ul>
          <li>
            <strong>Two sign-in cookies</strong> (<code>careertrack_access</code> and{" "}
            <code>careertrack_refresh</code>) keep you signed in. They are needed for the app to work, cannot
            be read by scripts on the page, and are deleted when you sign out.
          </li>
          <li>
            Your browser also remembers <strong>display settings</strong>, such as dark mode and whether the
            sidebar is open. These stay on your device.
          </li>
        </ul>
        <p>We use no cookies for advertising or tracking.</p>
      </Section>

      <Section id="age" title="9. Age">
        <p>
          CareerTrack is meant for people aged 18 or older. If you are younger, please use it only with
          permission from a parent or guardian.
        </p>
      </Section>

      <Section id="changes" title="10. Changes to this policy">
        <p>
          If we change this policy in an important way, we will tell you by email or in the app before the
          change applies. The date at the top always shows the current version. See also our{" "}
          <Link href="/terms">Terms of Service</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
