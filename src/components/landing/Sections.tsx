import type { CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ClipboardText,
  Envelope,
  Gauge,
  Handshake,
  LockSimple,
  Microphone,
  PhoneCall,
  Plus,
  Presentation,
  ShareNetwork,
} from "@phosphor-icons/react/ssr";
import { LogoMark } from "@/components/brand/Logo";
import { LiquidGlass } from "@/components/brand/LiquidGlass";
import { Reveal } from "@/components/home/Reveal";
import { AudienceArt, DeckArt, FeedbackArt, PrivateArt } from "./FeatureArt";
import { StepsDemo } from "./StepsDemo";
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
    <section className={`${styles.section} ${styles.white}`} aria-labelledby="how-title">
      <div className={styles.wrap}>
        <header className={styles.head}>
          <h2 id="how-title" className={styles.h2}>
            From invite to <em>ready</em> in three steps.
          </h2>
          <p className={styles.lead}>No scripts to write. Bring what you already have for the meeting.</p>
        </header>

        <StepsDemo className={styles.steps}>
          <li style={i(0)} className={styles.step} data-step>
            <span className={styles.stepNum} data-step-num>01</span>
            <h3 className={styles.h3}>
              <ClipboardText size={20} aria-hidden="true" /> Write a short brief
            </h3>
            <p className={styles.muted}>Pick the meeting type, who will be in the room, and the messages that must land. Add your deck.</p>
            <div className={styles.mini}>
              <span className={styles.chip} data-chip>Board review</span>
              <span className={styles.chip} data-chip>Audience: CFO</span>
              <span className={styles.chip} data-chip>45 min</span>
              <span className={`${styles.chip} ${styles.chipFile}`} data-chip>
                Q3-deck.pdf
                <span className={styles.upload} aria-hidden="true" data-upload />
              </span>
            </div>
          </li>
          <li style={i(1)} className={styles.step} data-step>
            <span className={styles.stepNum} data-step-num>02</span>
            <h3 className={styles.h3}>
              <Microphone size={20} aria-hidden="true" /> Rehearse out loud
            </h3>
            <p className={styles.muted}>The AI plays your audience by voice. It interrupts, pushes back, and asks the hard follow-up.</p>
            <div className={`${styles.mini} ${styles.miniVoice}`}>
              <span className={styles.voice} aria-hidden="true" data-voice>
                <i /><i /><i /><i /><i /><i /><i />
              </span>
              <span className={styles.quote} data-quote>&ldquo;What happens if adoption is half of that?&rdquo;</span>
            </div>
          </li>
          <li style={i(2)} className={styles.step} data-step>
            <span className={styles.stepNum} data-step-num>03</span>
            <h3 className={styles.h3}>
              <Gauge size={20} aria-hidden="true" /> See your readiness
            </h3>
            <p className={styles.muted}>Get a score for this exact meeting and the three fixes that move it most. Then run it again.</p>
            <div className={`${styles.mini} ${styles.miniScore}`}>
              <span className={styles.scoreBig} data-score data-from="64">82</span>
              <span className={styles.scoreMeta}>
                <b>Ready</b>
                <span className={styles.delta} data-delta>+18 since run 1</span>
              </span>
            </div>
          </li>
        </StepsDemo>
      </div>
    </section>
  );
}

/* ---------- Feedback showcase ---------- */

const breakdown = [
  { label: "Message coverage", value: 90 },
  { label: "Answers to hard questions", value: 74 },
  { label: "Delivery", value: 81 },
  { label: "Timing", value: 88 },
];

const fixes = [
  "Lead with the payback number. The CFO asked for it twice.",
  "Cut slide 7. You spent 4 minutes on it and it is not in your key messages.",
  "Slow down in the first minute: 182 words per minute, aim for 150.",
];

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

        <Reveal className={styles.report}>
          <div className={styles.reportCard} style={i(0)}>
            <div className={styles.reportHead}>
              <span>
                <b>Q3 board review</b>
                <span className={styles.muted}> · Run 3</span>
              </span>
              <span className={styles.readyPill}>Ready 82</span>
            </div>

            <ul className={styles.bars} aria-label="Score breakdown">
              {breakdown.map((b) => (
                <li key={b.label}>
                  <span className={styles.barLabel}>{b.label}</span>
                  <span className={styles.barTrack}>
                    <span className={styles.barFill} style={{ width: `${b.value}%` }} />
                  </span>
                  <span className={styles.barValue}>{b.value}</span>
                </li>
              ))}
            </ul>

            <div className={styles.fixes}>
              <p className={styles.fixesTitle}>Top 3 fixes</p>
              <ol>
                {fixes.map((f, n) => (
                  <li key={f}>
                    <span className={`${styles.fixNum} ${n === 0 ? styles.fixFirst : ""}`}>{n + 1}</span>
                    {f}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- Use cases ---------- */

const useCases = [
  {
    icon: Presentation,
    title: "Presentations",
    who: "Board, leadership, conference",
    ask: "Why should we fund this now, and not next quarter?",
  },
  {
    icon: PhoneCall,
    title: "Customer calls",
    who: "Buyer, user, unhappy customer",
    ask: "Your competitor is 20% cheaper. Why stay?",
  },
  {
    icon: Handshake,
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
          {useCases.map(({ icon: Icon, title, who, ask }, n) => (
            <li key={title} className={styles.case} style={i(n)}>
              <span className={styles.tile}>
                <Icon size={20} aria-hidden="true" />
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

const members = [
  { initials: "AM", name: "Alex Morgan", role: "Owner", sessions: 9, shared: true },
  { initials: "PS", name: "Priya Shah", role: "Member", sessions: 6, shared: true },
  { initials: "JL", name: "Jonas Lind", role: "Member", sessions: 4, shared: false },
  { initials: "MR", name: "Maya Ruiz", role: "Member", sessions: 2, shared: false },
];

export function Teams() {
  return (
    <section id="teams" className={`${styles.section} ${styles.white}`} aria-labelledby="teams-title">
      <div className={`${styles.wrap} ${styles.split} ${styles.splitReverse}`}>
        <div className={styles.splitCopy}>
          <h2 id="teams-title" className={styles.h2}>
            One owner. A whole team, <em>ready</em>.
          </h2>
          <p className={styles.lead}>Sign up, name your team, and invite colleagues by email. Everyone rehearses their own big moments.</p>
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
                  <span className={styles.avatar} aria-hidden="true">{m.initials}</span>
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
                "Up to 10 rehearsals per person per day",
              ].map((t) => (
                <li key={t}>
                  <Check size={16} weight="bold" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
            <Link className={styles.primary} href="/sign-up">
              Start your team <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </Link>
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

export function FinalCta() {
  return (
    <section className={`${styles.section} ${styles.white} ${styles.ctaSection}`} aria-labelledby="cta-title">
      <div className={styles.wrap}>
        <div className={styles.cta} data-nav-tone="dark">
          <div className={styles.ctaRibs} aria-hidden="true" />
          <h2 id="cta-title" className={styles.ctaTitle}>
            Your next room is <em>waiting</em>.
          </h2>
          <p className={styles.ctaLead}>Make your team in two minutes. Rehearse your first meeting today.</p>
          <div className={styles.ctaActions}>
            <Link className={styles.ctaLight} href="/sign-up">
              <span className={styles.dot} />
              Start a dry run
            </Link>
            <Link className={styles.ctaGlass} href="/sign-in">
              <LiquidGlass bezel={14} strength={24} />
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`${styles.wrap} ${styles.footerRow}`}>
        <Link className={styles.footerLogo} href="/" aria-label="GRWU home">
          <LogoMark variant="onLight" />
          GRWU
        </Link>
        <nav className={styles.footerLinks} aria-label="Footer">
          <Link href="#product">Product</Link>
          <Link href="#teams">For teams</Link>
          <Link href="#pricing">Pricing</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
        <span className={styles.mutedMono}>© 2026 GRWU</span>
      </div>
    </footer>
  );
}
