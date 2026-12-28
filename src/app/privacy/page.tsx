import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy policy · GRWU",
  description: "What GRWU collects, why, and what you can ask of us.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy policy"
      title={
        <>
          What we keep, and <em>why</em>.
        </>
      }
      lead="A rehearsal is private by default. Here is what GRWU collects, what it does with it, and what you can ask of us."
      updated="28 December 2026"
    >
      <h2>1. What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your name, email address and password (stored only as a hash).</li>
        <li><strong>Team details:</strong> the team name, who is in it, and invite links.</li>
        <li><strong>Rehearsal content:</strong> the decks and briefs you upload, the audio of your rehearsal, the
          transcript, and the feedback and scores we produce from them.</li>
        <li><strong>Usage:</strong> when you rehearse, for how long, and basic technical logs that keep the service
          working.</li>
      </ul>

      <h2>2. How we use it</h2>
      <ul>
        <li>To run your rehearsal: build the AI audience from your brief and deck, hold the conversation, and produce
          your feedback.</li>
        <li>To run your team: show owners who is on the team and how active it is, never the content of a rehearsal
          unless you share it.</li>
        <li>To keep GRWU working and safe, and to improve it during the pilot using aggregate, non-identifying numbers.</li>
      </ul>
      <p>We do not sell your data, and we do not use your rehearsals to train AI models.</p>

      <h2>3. Where it is processed</h2>
      <p>
        GRWU runs on Amazon Web Services in the United States (us-east-1). The AI audience and the feedback use models
        on Amazon Bedrock inside our own AWS account. Your audio is streamed to the model during the rehearsal and is not
        kept by the model provider.
      </p>

      <h2>4. How long we keep it</h2>
      <ul>
        <li>Rehearsal audio is kept only as long as needed to produce the transcript and feedback.</li>
        <li>Transcripts, feedback and decks stay in your account so you can look back at earlier runs, until you delete
          them or your account.</li>
        <li>Account and team details stay while your account exists.</li>
      </ul>

      <h2>5. Who can see it</h2>
      <ul>
        <li>You, for your own rehearsals.</li>
        <li>Your team owner, for team activity and anything you choose to share.</li>
        <li>The GRWU administrator, for your name, email address, sign-up date and how many sessions you have run. The
          admin page never shows a rehearsal, a transcript or a score.</li>
        <li>Our service providers, limited to AWS, which hosts and processes the data under its own security and privacy
          terms.</li>
      </ul>

      <h2>6. Your rights</h2>
      <p>
        Under UK GDPR you can ask to see the data we hold about you, correct it, have it deleted, or receive a copy.
        Deleting your account removes your rehearsals and personal data. Ask through your team owner or by replying to
        any email we have sent you, and we will respond within a month.
      </p>

      <h2>7. Cookies</h2>
      <p>
        GRWU uses only the cookies it needs to keep you signed in. There are no advertising or tracking cookies.
      </p>

      <h2>8. Changes</h2>
      <p>
        We will update this policy as the pilot develops and tell you when we do. The{" "}
        <Link href="/terms">terms of service</Link> explain the rest of how GRWU works.
      </p>
    </LegalPage>
  );
}
