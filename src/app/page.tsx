import { HeroCta } from "@/components/home/HeroCta";
import { GoogleMeetMark } from "@/components/home/PlatformMarks";
import { Microphone, PhoneDisconnect, VideoCamera } from "@phosphor-icons/react/ssr";
import { LogoMark } from "@/components/brand/Logo";
import Image from "next/image";
import Link from "next/link";
import { SiteNav } from "@/components/home/SiteNav";
import {
  Faq,
  Features,
  FeedbackShowcase,
  FinalCta,
  Footer,
  HowItWorks,
  Pricing,
  Teams,
  UseCases,
} from "@/components/landing/Sections";
import { HeroMotion } from "@/components/motion/HeroMotion";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import styles from "./page.module.css";

// Runs before first paint: hides the animated hero parts until GSAP plays them (never with reduced motion).
// Falls back to showing everything after 3s if the motion script never runs.
const motionGate = `if(!matchMedia("(prefers-reduced-motion: reduce)").matches){var d=document.documentElement;d.classList.add("motion-pending");setTimeout(function(){d.classList.remove("motion-pending")},3000)}`;

// The hero card: a rehearsal in progress. Three AI personas, one speaking, and the captions.
// The portraits are generated (Stable Image Core on Amazon Bedrock); nobody real.
const room = [
  { photo: "/avatars/dana.jpg", name: "Dana", role: "CFO", talking: true },
  { photo: "/avatars/priya.jpg", name: "Priya", role: "Chair", talking: false },
  { photo: "/avatars/tom.jpg", name: "Tom", role: "Investor", talking: false },
];

export default function Home() {
  return (
    <main className={styles.page}>
      <script dangerouslySetInnerHTML={{ __html: motionGate }} />
      <SmoothScroll />
      <HeroMotion />
      <SiteNav />
      <div className={styles.navRule} aria-hidden="true" />

      <div className={styles.rail}>
      <section className={styles.hero} aria-labelledby="hero-title" data-hero>

        <div className={styles.navSpace} aria-hidden="true" />

        <div className={styles.stage}>
          {/* Desktop: the card floats on the right, centred vertically in the hero. */}
          <div className={styles.dockRail}>
            <div className={styles.dock} data-anim="card">
              <div className={styles.shot}>
              <aside className={styles.card} aria-label="Example: a rehearsal in progress in the GRWU app">
                <div className={styles.winBar} data-anim-item>
                  <LogoMark size={18} variant="onLight" animated={false} />
                  <span className={styles.winTitle}>GRWU</span>
                </div>
                <div className={styles.cardHead} data-anim-item>
                  <span className={styles.cardTitle}>
                    Q3 board review
                    <span className={styles.cardMeta}>Thursday 10:00 · 45 min · Board</span>
                  </span>
                  <span className={styles.clock}>06:12 / 45:00</span>
                </div>
                <div className={styles.tiles} data-anim-item>
                  {room.map((p) => (
                    <div className={`${styles.tile} ${p.talking ? styles.talking : ""}`} key={p.name}>
                      <span className={styles.avatar}>
                        <Image className={styles.photo} src={p.photo} alt="" fill sizes="96px" priority />
                      </span>
                      <span className={styles.tileName}>
                        <span className={styles.nameFull}>{p.name}, {p.role}</span>
                        <span className={styles.nameShort}>{p.name}</span>
                        {p.talking && <span className={styles.wave} aria-hidden="true" data-wave><i /><i /><i /><i /></span>}
                      </span>
                    </div>
                  ))}
                </div>
                <div className={styles.captions} data-anim-item>
                  <p><b>CFO</b>Hello everyone. Shall we start with the numbers?</p>
                </div>
                <div className={styles.cardFoot} data-anim-item>
                  <span className={styles.coach}>
                    <LogoMark size={26} variant="onLight" />
                    Coach is listening and taking notes
                  </span>
                </div>
              </aside>
              </div>
              {/* Floating chips: where the call is, who wants to speak, and the call controls. Desktop only. */}
              <span className={`${styles.chip} ${styles.chipMeet}`} data-anim-item>
                <GoogleMeetMark className={styles.chipLogo} />
                Google Meet
              </span>
              <span className={`${styles.chip} ${styles.chipAsk}`} data-anim-item>
                <span className={styles.chipAvatar}>
                  <Image src="/avatars/tom.jpg" alt="" fill sizes="28px" />
                </span>
                Tom has a question
                <i className={styles.chipDot} aria-hidden="true" />
              </span>
              <span className={`${styles.chip} ${styles.chipControls}`} data-anim-item aria-hidden="true">
                <Microphone size={16} />
                <VideoCamera size={16} />
                <span className={styles.chipEnd}><PhoneDisconnect size={14} weight="fill" /></span>
              </span>
            </div>
          </div>

          <div className={styles.copy} data-hero-copy>
            <h1 id="hero-title" className={styles.title} data-anim="title">
              <span className={styles.titleLine}>Rehearse the room</span>{" "}
              <span className={styles.titleLine}><em>before</em> you walk into it.</span>
            </h1>
            <p className={styles.lead} data-anim="cta">
              Upload the deck. A live AI audience asks the questions you fear, in your own words and out loud.
              You get a readiness score and three fixes before the meeting that counts.
            </p>
            <div className={styles.cta}>
              <HeroCta />
              <Link className={`${styles.btn} ${styles.btnGhost}`} href="#how" data-anim="cta">
                See how it works
              </Link>
            </div>
          </div>
        </div>
      </section>
        <Features />
        <HowItWorks />
        <FeedbackShowcase />
        <UseCases />
        <Teams />
        <Pricing />
        <Faq />
        <FinalCta />
        <Footer />
      </div>
    </main>
  );
}
