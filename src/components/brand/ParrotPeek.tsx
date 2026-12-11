import styles from "./ParrotPeek.module.css";

/*
  The GRWU parrot peeking over an edge: it rises, looks left, looks right, ducks down,
  stays hidden for about four seconds, and repeats (9s loop, ParrotPeek.module.css).
  Same drawing as the logo (Logo.tsx), with open eyes: it looks around by moving only its eyes.
  Place it in a positioned parent, just before the element it hides behind; the window
  clips the bird, so it disappears completely when it ducks.
*/
export function ParrotPeek({ className }: { className?: string }) {
  return (
    <span className={`${styles.window} ${className ?? ""}`} aria-hidden="true">
      <svg className={styles.head} viewBox="262 150 520 440">
        <g fill="var(--grwu-white)">
          <ellipse cx="540" cy="208" rx="26" ry="54" transform="rotate(32 540 208)" />
          <ellipse cx="584" cy="200" rx="20" ry="44" transform="rotate(64 584 200)" />
          <ellipse cx="522" cy="526" rx="270" ry="300" />
        </g>
        <ellipse cx="350" cy="492" rx="50" ry="38" fill="var(--grwu-parrot-cheek)" />
        <ellipse cx="694" cy="492" rx="50" ry="38" fill="var(--grwu-parrot-cheek)" />
        {/* Only the eyes move when it looks around. */}
        <g className={styles.eyes} fill="var(--grwu-ink)">
          <circle cx="392" cy="432" r="24" />
          <circle cx="652" cy="432" r="24" />
        </g>
        <path d="M480 470 C480 432 500 404 522 404 C544 404 564 432 564 470 C564 494 546 514 522 514 C498 514 480 494 480 470 Z" fill="var(--grwu-parrot-beak)" />
      </svg>
    </span>
  );
}
