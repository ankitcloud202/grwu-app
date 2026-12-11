import styles from "./Logo.module.css";

type LogoMarkProps = {
  size?: number;
  className?: string;
  /** "onDark" (default) adds a faint white ring so the Sky Blue tile stands out on dark or blue backgrounds. */
  variant?: "onDark" | "onLight";
  /** Talk and hop. Defaults to true. Motion stops for users who prefer reduced motion. */
  animated?: boolean;
};

/*
  The GRWU mark: the parrot mascot, because parrots talk and GRWU is about speaking out loud.
  A vector copy of branding/mascot/grwu-parrot.png (candidate A2 from the ip-as-logo skill),
  split into parts so the beak can talk and the bird can hop. Colours: branding/tokens.css.
  The viewBox crops the 1024 px master to the face, like an app icon: the body runs off the bottom.
*/
export function LogoMark({ size = 32, className, variant = "onDark", animated = true }: LogoMarkProps) {
  return (
    <svg
      viewBox="262 132 520 520"
      width={size}
      height={size}
      className={`${styles.mark} ${animated ? styles.animated : ""} ${className ?? ""}`}
      aria-hidden="true"
    >
      <rect x="262" y="132" width="520" height="520" fill="var(--grwu-parrot-bg)" />
      <ellipse className={styles.shadow} cx="518" cy="842" rx="250" ry="26" fill="var(--grwu-parrot-shadow)" />

      {/* Feet stay on the ground while the body hops. */}
      <g fill="none" stroke="var(--grwu-ink)" strokeWidth="18" strokeLinecap="round">
        <path d="M420 786 L418 846 M366 846 Q418 822 474 846" />
        <path d="M612 786 L614 846 M560 846 Q614 822 668 846" />
      </g>

      <g className={styles.bird}>
        {/* Crest, wings and body: one white silhouette. */}
        <g fill="var(--grwu-white)">
          <ellipse cx="540" cy="208" rx="26" ry="54" transform="rotate(32 540 208)" />
          <ellipse cx="584" cy="200" rx="20" ry="44" transform="rotate(64 584 200)" />
          <ellipse cx="246" cy="602" rx="34" ry="66" transform="rotate(16 246 602)" />
          <ellipse cx="796" cy="602" rx="32" ry="62" transform="rotate(-16 796 602)" />
          <ellipse cx="522" cy="526" rx="270" ry="300" />
        </g>

        {/* Face */}
        <ellipse cx="342" cy="496" rx="50" ry="38" fill="var(--grwu-parrot-cheek)" />
        <ellipse cx="704" cy="496" rx="50" ry="38" fill="var(--grwu-parrot-cheek)" />
        <g fill="none" stroke="var(--grwu-ink)" strokeWidth="13" strokeLinecap="round">
          <path d="M352 438 Q385 468 418 438" />
          <path d="M634 438 Q667 468 700 438" />
        </g>

        {/* Beak: the mouth opens and the lower beak drops as it talks. */}
        <rect className={styles.mouth} x="482" y="452" width="80" height="28" rx="6" fill="var(--grwu-ink)" />
        <path
          className={styles.jaw}
          d="M482 478 L562 478 C560 500 544 516 522 516 C500 516 484 500 482 478 Z"
          fill="var(--grwu-parrot-beak)"
        />
        <path d="M480 456 C480 420 500 394 522 394 C544 394 564 420 564 456 Z" fill="var(--grwu-parrot-beak)" />
      </g>
      {variant === "onDark" && (
        <rect
          x="262"
          y="132"
          width="520"
          height="520"
          rx="120"
          fill="none"
          stroke="var(--grwu-white)"
          strokeOpacity="0.55"
          strokeWidth="30"
        />
      )}
    </svg>
  );
}
