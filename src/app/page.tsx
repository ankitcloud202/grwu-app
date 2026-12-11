import Link from "next/link";
import { Play } from "@phosphor-icons/react/ssr";
import { LiquidGlass } from "@/components/brand/LiquidGlass";
import { HeroArt } from "@/components/home/HeroArt";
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

const upcoming = [
  { day: "Thursday", title: "Q3 board review", start: "10:00", end: "10:45", duration: "45 min", ready: 82 },
  { day: "Friday", title: "Northwind renewal call", start: "14:00", end: "14:30", duration: "30 min", ready: 64 },
];

export default function Home() {
  return (
    <main className={styles.page}>
      <script dangerouslySetInnerHTML={{ __html: motionGate }} />
      <SmoothScroll />
      <HeroMotion />
      <SiteNav />
      <section className={styles.hero} aria-labelledby="hero-title" data-nav-tone="dark" data-hero>
        <HeroArt className={styles.art} />
        <div className={styles.ribs} aria-hidden="true" />
        <div className={styles.scrim} aria-hidden="true" />
        <div className={styles.noise} aria-hidden="true" />

        <div className={styles.navSpace} aria-hidden="true" />

        <div className={styles.stage}>
          {/* Desktop: the card floats on the right, centred vertically in the hero. */}
          <div className={styles.dockRail}>
            <div className={styles.dock} data-anim="card">
              <aside className={styles.card} aria-label="Example: upcoming rehearsals">
                <LiquidGlass />
                <div className={styles.cardHead} data-anim-item>
                  <span>Next 7 days</span>
                  <span>{upcoming.length} events</span>
                </div>
                {upcoming.map((slot) => (
                  <div className={styles.slot} key={slot.title} data-anim-item>
                    <div className={styles.slotTop}>
                      <span className={styles.slotDay}>{slot.day}</span>
                      <span className={`${styles.ready} ${slot.ready >= 75 ? styles.readyGood : styles.readyLow}`}>
                        Ready <span data-count>{slot.ready}</span>
                      </span>
                    </div>
                    <div className={styles.slotTitle}>{slot.title}</div>
                    <div className={styles.slotTime}>
                      <span>{slot.start}</span>
                      <span className={styles.line} />
                      <span className={styles.dur}>{slot.duration}</span>
                      <span className={styles.line} />
                      <span>{slot.end}</span>
                    </div>
                  </div>
                ))}
                <div className={styles.cardFoot} data-anim-item>
                  <span className={styles.wave} aria-hidden="true" data-wave><i /><i /><i /><i /></span>
                  CFO persona is ready to rehearse
                </div>
              </aside>
            </div>
          </div>

          <div className={styles.copy} data-hero-copy>
            <h1 id="hero-title" className={styles.title} data-anim="title">
              Rehearse the room <em>before</em> you walk into it.
            </h1>
            <div className={styles.cta}>
              <Link className={`${styles.btn} ${styles.btnLight}`} href="/sign-up" data-anim="cta" data-magnetic>
                <span className={styles.dot} data-pulse />
                Start a dry run
              </Link>
              <Link className={`${styles.btn} ${styles.btnGlass}`} href="#demo" data-anim="cta-glass" data-magnetic>
                <LiquidGlass bezel={14} strength={24} />
                <Play size={16} weight="fill" aria-hidden="true" />
                Watch a 60s demo
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className={styles.rail}>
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
