import type { CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Check,
  Envelope,
  LockSimple,
  Plus,
  ShareNetwork,
} from "@phosphor-icons/react/ssr";
import { LogoMark } from "@/components/brand/Logo";
import { AuthLink } from "@/components/home/AuthLink";
import { LiquidGlass } from "@/components/brand/LiquidGlass";
import { ParrotPeek } from "@/components/brand/ParrotPeek";
import { Reveal } from "@/components/home/Reveal";
import { AudienceArt, CallArt, DeckArt, DryRunArt, FeedbackArt, PresentationArt, PrivateArt } from "./FeatureArt";
import { FeedbackDemo } from "./FeedbackDemo";
import { StepCard } from "./StepCard";
import styles from "./landing.module.css";

const i = (n: number) => ({ "--i": n }) as CSSProperties;

/* ---------- Features ---------- */

const features = [
  { art: DeckArt, title: "Your real deck", text: "Upload the slides. The panel asks about them." },
  { art: AudienceArt, title: "Your real audience", text: "CFO, buyer, or board, built from your brief." },
  { art: FeedbackArt, title: "Feedback in a minute", text: "A readiness score and your top three fixes." },
  { art: PrivateArt, title: "Private by default", text: "You choose what your team owner sees." },
];

export function Features() {
  return (
    <section id="product" className={`${styles.section} ${styles.white}`} aria-label="What GRWU does">
      <div className={styles.wrap}>
        <Reveal as="ul" className={styles.features}>
          {features.map(({ art: Art, title, text }, n) => (
            <li key={title} style={i(n)}>
              <span className={styles.art}>
                <Art />
              </span>
              <b>{title}</b>
              <span className={styles.muted}>{text}</span>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- How it works ---------- */

export function HowItWorks() {
  return (
    <section id="how" className={`${styles.section} ${styles.white}`} aria-labelledby="how-title">
      <div className={styles.wrap}>
        <header className={styles.head}>
          <h2 id="how-title" className={styles.h2}>
            From invite to <em>ready</em> in three steps.
          </h2>
          <p className={styles.lead}>No scripts to write. Bring what you already have for the meeting.</p>
        </header>

        <Reveal as="ul" className={styles.steps}>
          <StepCard index={0} scene="brief" photo="/steps/brief-sea.jpg" title="Write a short brief">
            Pick the meeting type, who will be in the room, and the messages that must land. Add your deck.
          </StepCard>
          <StepCard index={1} scene="rehearse" photo="/steps/voice-sea.jpg" title="Rehearse out loud">
            The AI plays your audience by voice. It interrupts, pushes back, and asks the hard follow-up.
          </StepCard>
          <StepCard index={2} scene="ready" photo="/steps/score-sea.jpg" title="See your readiness">
            Get a score for this exact meeting and the three fixes that move it most. Then run it again.
          </StepCard>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- Feedback showcase ---------- */

export function FeedbackShowcase() {
  return (
    <section className={`${styles.section} ${styles.mist}`} aria-labelledby="feedback-title">
      <div className={`${styles.wrap} ${styles.split}`}>
        <div className={styles.splitCopy}>
          <h2 id="feedback-title" className={styles.h2}>
            Feedback that says what to fix <em>first</em>.
          </h2>
          <p className={styles.lead}>
            Not a wall of corrections. GRWU scores you against your own brief, then picks the three changes
            with the biggest effect.
          </p>
          <ul className={styles.checks}>
            <li><Check size={16} weight="bold" aria-hidden="true" />Scored for this meeting, not a generic standard</li>
            <li><Check size={16} weight="bold" aria-hidden="true" />Fair to every accent: clarity, not a &ldquo;standard&rdquo; voice</li>
            <li><Check size={16} weight="bold" aria-hidden="true" />A better answer for your weakest question</li>
          </ul>
        </div>

        <div className={styles.report}>
          <div className={styles.showArt}>
            <Image className={styles.showPhoto} src="/steps/brief-sea.jpg" alt="" fill sizes="(min-width: 961px) 620px, 100vw" />
            <div className={styles.showPaper}>
              <FeedbackDemo />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Use cases ---------- */

const useCases = [
  {
    art: PresentationArt,
    title: "Presentations",
    who: "Board, leadership, conference",
    ask: "Why should we fund this now, and not next quarter?",
  },
  {
    art: CallArt,
    title: "Customer calls",
    who: "Buyer, user, unhappy customer",
    ask: "Your competitor is 20% cheaper. Why stay?",
  },
  {
    art: DryRunArt,
    title: "Client dry runs",
    who: "The real stakeholders, by role",
    ask: "Walk me through the risk if the launch slips.",
  },
];

export function UseCases() {
  return (
    <section className={`${styles.section} ${styles.white}`} aria-labelledby="cases-title">
      <div className={styles.wrap}>
        <header className={styles.head}>
          <h2 id="cases-title" className={styles.h2}>
            For the meetings that <em>matter</em>.
          </h2>
          <p className={styles.lead}>Each audience has its own goals, style, and pressure. Set the difficulty from friendly to tough.</p>
        </header>

        <Reveal as="ul" className={styles.cases}>
          {useCases.map(({ art: Art, title, who, ask }, n) => (
            <li key={title} className={styles.case} style={i(n)}>
              <span className={styles.art}>
                <Art />
              </span>
              <h3 className={styles.h3}>{title}</h3>
              <p className={styles.muted}>{who}</p>
              <blockquote className={styles.ask}>&ldquo;{ask}&rdquo;</blockquote>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- Teams ---------- */

// Portraits are generated (Stable Image Core on Amazon Bedrock); nobody real.
const members = [
  { photo: "/avatars/alex.jpg", name: "Alex Morgan", role: "Owner", sessions: 9, shared: true },
  { photo: "/avatars/priya-shah.jpg", name: "Priya Shah", role: "Member", sessions: 6, shared: true },
  { photo: "/avatars/jonas.jpg", name: "Jonas Lind", role: "Member", sessions: 4, shared: false },
  { photo: "/avatars/maya.jpg", name: "Maya Ruiz", role: "Member", sessions: 2, shared: false },
];

export function Teams() {
  return (
    <section id="teams" className={`${styles.section} ${styles.white}`} aria-labelledby="teams-title">
      <div className={`${styles.wrap} ${styles.split} ${styles.splitReverse}`}>
        <div className={styles.splitCopy}>
          <h2 id="teams-title" className={styles.h2}>
            One owner. A whole team, <em>ready</em>.
          </h2>
          <p className={styles.lead}>Sign up and your team is ready. Invite colleagues with a link. Everyone rehearses their own big moments.</p>
          <ul className={styles.points}>
            <li>
              <Envelope size={20} aria-hidden="true" />
              <span><b>Invite by email.</b> A one-time link adds each person to your team.</span>
            </li>
            <li>
              <LockSimple size={20} aria-hidden="true" />
              <span><b>Private practice.</b> Owners see that someone practised, not how it went.</span>
            </li>
            <li>
              <ShareNetwork size={20} aria-hidden="true" />
              <span><b>Share when ready.</b> Each person chooses which results to share.</span>
            </li>
          </ul>
        </div>

        <Reveal className={styles.report}>
          <div className={styles.reportCard} style={i(0)}>
            <div className={styles.reportHead}>
              <b>Acme sales team</b>
              <span className={styles.mutedMono}>4 people</span>
            </div>
            <ul className={styles.members}>
              {members.map((m) => (
                <li key={m.name}>
                  <span className={styles.avatar} aria-hidden="true">
                    <Image src={m.photo} alt="" fill sizes="36px" />
                  </span>
                  <span className={styles.memberName}>
                    <b>{m.name}</b>
                    <span className={styles.muted}>{m.role}</span>
                  </span>
                  <span className={styles.mutedMono}>{m.sessions} runs</span>
                  <span className={m.shared ? styles.sharedPill : styles.privatePill}>
                    {m.shared ? "Shared" : <><LockSimple size={12} aria-hidden="true" /> Private</>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- Pricing ---------- */

export function Pricing() {
  return (
    <section id="pricing" className={`${styles.section} ${styles.mist}`} aria-labelledby="pricing-title">
      <div className={styles.wrap}>
        <header className={`${styles.head} ${styles.center}`}>
          <h2 id="pricing-title" className={styles.h2}>
            Free while we <em>pilot</em>.
          </h2>
          <p className={styles.lead}>We are working with a small group of teams. Help shape GRWU and pay nothing during the pilot.</p>
        </header>

        <Reveal className={styles.priceWrap}>
          <div className={styles.price} style={i(0)}>
            <div className={styles.priceTop}>
              <span className={styles.priceName}>Pilot</span>
              <span className={styles.priceAmount}>
                $0<span className={styles.muted}> / person</span>
              </span>
            </div>
            <ul className={styles.priceList}>
              {[
                "Up to 25 people per team",
                "Presentations, customer calls, client dry runs",
                "Deck upload and a persona for each rehearsal",
                "Readiness score and top three fixes",
                "Up to 5 rehearsals per person per day, 80 per month",
              ].map((t) => (
                <li key={t}>
                  <Check size={16} weight="bold" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
            <AuthLink className={styles.primary} href="/sign-up" signedInHref="/team">
              Start your team <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </AuthLink>
            <p className={styles.priceNote}>Paid plans come after the pilot. We will tell you before anything changes.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- FAQ ---------- */

const faqs = [
  {
    q: "Who can see my rehearsals?",
    a: "Only you. Your team owner sees that you practised and when. They see a score or a recording only if you choose to share that result.",
  },
  {
    q: "What happens to my deck and recordings?",
    a: "They stay in your account. Recordings are deleted after 30 days. You can delete all your data at any time.",
  },
  {
    q: "How is the readiness score made?",
    a: "GRWU checks your rehearsal against your brief: which key messages you said clearly, how you answered the hard questions, your pace and filler words, and your timing.",
  },
  {
    q: "Does my accent affect the score?",
    a: "No. Clarity measures how easy you are to understand, not how close you sound to one accent.",
  },
  {
    q: "What do I need to start?",
    a: "A browser and a microphone. Rehearsals are in English during the pilot.",
  },
];

export function Faq() {
  return (
    <section className={`${styles.section} ${styles.white}`} aria-labelledby="faq-title">
      <div className={`${styles.wrap} ${styles.faqGrid}`}>
        <h2 id="faq-title" className={styles.h2}>
          Questions, <em>answered</em>.
        </h2>
        <div className={styles.faqList}>
          {faqs.map((f) => (
            <details key={f.q} className={styles.faq}>
              <summary>
                {f.q}
                <Plus size={20} aria-hidden="true" className={styles.faqIcon} />
              </summary>
              <p className={styles.muted}>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Final call to action + footer ---------- */

/* The stage: the closing call to action. A dark field, a stage glow on the horizon, and two of
   the audience's questions floating under the buttons. The parrot now lives in the footer. */
export function FinalCta() {
  return (
    <section className={`${styles.section} ${styles.white} ${styles.ctaSection}`} aria-labelledby="cta-title">
      <div className={styles.wrap}>
        <div className={styles.cta} data-nav-tone="dark">
          <div className={styles.ctaGlow} aria-hidden="true" />
          <div className={styles.ctaRibs} aria-hidden="true" />
          <h2 id="cta-title" className={styles.ctaTitle}>
            Say it out loud <em>before</em> it counts.
          </h2>
          <p className={styles.ctaLead}>A live AI audience for the board review, the renewal call and the pitch. Rehearse, get scored, walk in ready.</p>
          <div className={styles.ctaActions}>
            <AuthLink className={styles.ctaLight} href="/sign-up" signedInHref="/rehearsals/new">
              <span className={styles.dot} />
              Start a dry run
            </AuthLink>
            <AuthLink
              className={styles.ctaGlass}
              href="/sign-in"
              signedInHref="/dashboard"
              signedInChildren={
                <>
                  <LiquidGlass bezel={14} strength={24} />
                  Open dashboard
                </>
              }
            >
              <LiquidGlass bezel={14} strength={24} />
              Sign in
            </AuthLink>
          </div>
          <span className={`${styles.ctaWhisper} ${styles.ctaWhisperLeft}`} aria-hidden="true">
            <b>Chair</b>What is the ask, in one line?
          </span>
          <span className={`${styles.ctaWhisper} ${styles.ctaWhisperRight}`} aria-hidden="true">
            <b className={styles.ctaWhisperPink}>CFO</b>And if churn doubles?
          </span>
        </div>
      </div>
    </section>
  );
}

const footerColumns = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "/#product" },
      { label: "For teams", href: "/#teams" },
      { label: "Pricing", href: "/#pricing" },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "Start a dry run", href: "/sign-up" },
      { label: "Sign in", href: "/sign-in" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "Help", href: "mailto:help@grwu.app" },
    ],
  },
];

/*
  The footer: the brand and the links on a pale sky, then a quiet scene that the page fades
  into. The parrot looks out from behind a Sky Blue hill, with paler ridges behind it, above the clouds. The scene is
  decoration only (aria-hidden); it is drawn with CSS and the same vector bird as the logo.
*/
export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`${styles.wrap} ${styles.footerTop}`}>
        <div className={styles.footerBrand}>
          <Link className={styles.footerLogo} href="/" aria-label="GRWU home">
            <LogoMark variant="onLight" />
            GRWU
          </Link>
          <p className={styles.footerTagline}>Rehearse the room before you walk into it.</p>
        </div>
        <nav className={styles.footerCols} aria-label="Footer">
          {footerColumns.map((col) => (
            <div key={col.title} className={styles.footerCol}>
              <h2>{col.title}</h2>
              <ul>
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.href.startsWith("mailto:") ? <a href={l.href}>{l.label}</a> : <Link href={l.href}>{l.label}</Link>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className={`${styles.wrap} ${styles.footerMeta}`}>
        <span>Get ready with us.</span>
        <span>© 2026 GRWU</span>
      </div>

      <div className={styles.scene} aria-hidden="true">
        <div className={styles.sceneGlow} />
        <span className={`${styles.sceneCloud} ${styles.sceneCloudFar}`} />
        <div className={`${styles.sceneRidge} ${styles.sceneRidgeLeft}`} />
        <div className={`${styles.sceneRidge} ${styles.sceneRidgeRight}`} />
        <ParrotPeek className={styles.sceneBird} outlined />
        <div className={styles.sceneHill} />
        <span className={`${styles.sceneCloud} ${styles.sceneCloudLeft}`} />
        <span className={`${styles.sceneCloud} ${styles.sceneCloudRight}`} />
        <span className={`${styles.sceneCloud} ${styles.sceneCloudLow}`} />
      </div>
    </footer>
  );
}
