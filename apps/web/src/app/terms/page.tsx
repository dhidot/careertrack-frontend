import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, Section } from "@/features/legal/components/legal-page";
import { LEGAL_CONTACT, OPERATOR } from "@/features/legal/terms-version";

export const metadata: Metadata = {
  title: "Terms of Service · CareerTrack",
  description: "The rules for using CareerTrack.",
};

const mail = `mailto:${LEGAL_CONTACT}`;

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={
        <p>
          These are the rules for using CareerTrack, a free tool to track your job applications, run by{" "}
          {OPERATOR} in Indonesia. By creating an account you agree to these Terms and to our{" "}
          <Link href="/privacy" className="text-primary underline">
            Privacy Policy
          </Link>
          .
        </p>
      }
    >
      <Section id="account" title="1. Your account">
        <ul>
          <li>Give a real email address. You need it to confirm your account.</li>
          <li>Keep your password secret. You are responsible for what happens in your account.</li>
          <li>One person, one account. Do not share an account or create accounts for others.</li>
          <li>You should be 18 or older, or have permission from a parent or guardian.</li>
        </ul>
      </Section>

      <Section id="content" title="2. Your data stays yours">
        <p>
          Everything you put into CareerTrack, such as applications, notes and your CV, belongs to you. You let
          us store and show it to you only so the service can work. We do not use it for anything else. How we
          handle it is explained in the <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </Section>

      <Section id="rules" title="3. What you must not do">
        <ul>
          <li>Try to get into other people&apos;s accounts or data.</li>
          <li>Attack, overload or scan the service, or get around its limits.</li>
          <li>Use bots or scripts to create accounts or send large numbers of requests.</li>
          <li>Upload anything illegal, harmful or that you have no right to share.</li>
          <li>Use CareerTrack to send spam or to harm other people.</li>
        </ul>
        <p>
          If you find a security problem, please tell us at <a href={mail}>{LEGAL_CONTACT}</a> instead of using
          it.
        </p>
      </Section>

      <Section id="limits" title="4. Limits">
        <p>
          To keep the service fair and running, some things have limits. For example, one CV file of up to 2 MB
          per account, and a maximum number of requests per minute. We may change these limits when needed.
        </p>
      </Section>

      <Section id="free" title="5. A free service, as it is">
        <p>
          CareerTrack is free and offered &quot;as is&quot;. We work hard to keep it running and your data safe,
          and we keep daily backups. Still, we cannot promise it will always be available or free of errors.
          Keep your own copy of anything you cannot afford to lose, such as your final CV.
        </p>
        <p>
          As far as the law allows, we are not responsible for losses caused by the service being unavailable,
          by errors, or by decisions you make based on it (for example, missing an interview).
        </p>
      </Section>

      <Section id="ending" title="6. Ending your account">
        <p>
          You can stop using CareerTrack and ask us to delete your account at any time (see the{" "}
          <Link href="/privacy#rights">Privacy Policy</Link>). We may suspend or close an account that breaks
          these Terms. Where it is safe to do so, we will tell you why first.
        </p>
        <p>
          If we ever shut down CareerTrack, we will tell you at least 30 days before, so you can save your data.
        </p>
      </Section>

      <Section id="changes" title="7. Changes">
        <p>
          We may update these Terms. For important changes, we will tell you by email or in the app before they
          apply. If you keep using CareerTrack after that, you accept the new Terms.
        </p>
      </Section>

      <Section id="law" title="8. Law and contact">
        <p>
          These Terms follow the laws of the Republic of Indonesia. If there is a problem, please contact us
          first at <a href={mail}>{LEGAL_CONTACT}</a>. We will try to solve it together.
        </p>
      </Section>
    </LegalPage>
  );
}
