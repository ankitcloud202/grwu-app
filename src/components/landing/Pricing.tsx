import { Check } from "@phosphor-icons/react/ssr";
import { AuthLink } from "@/components/home/AuthLink";
import { Reveal } from "@/components/motion/Reveal";
import theme from "./theme.module.css";
import styles from "./Pricing.module.css";

const INCLUDED = [
  "Up to 25 people in a team",
  "Presentations, customer calls and client dry runs",
  "Deck upload, and an audience for each rehearsal",
  "Five rehearsals a person a day, 80 a month",
];

export function Pricing() {
  return (
    <section id="pricing" data-at="1600" data-tone="day" className={`${theme.pad} ${theme.screen} ${styles.ground}`}>
      <Reveal className={styles.pricing}>
        <div>
          <p className={`${theme.figure} ${styles.price}`}>$0</p>
          <h2 className={theme.h2}>Free while we pilot.</h2>
        </div>
        <div className={styles.offer}>
          <ul>
            {INCLUDED.map((line) => (
              <li key={line}>
                <Check size={20} aria-hidden="true" />
                {line}
              </li>
            ))}
          </ul>
          <p>Paid plans come later. We will tell you before anything changes.</p>
          <AuthLink href="/sign-up" signedInHref="/team" className={theme.btnInk}>
            Start your team
          </AuthLink>
        </div>
      </Reveal>
    </section>
  );
}
