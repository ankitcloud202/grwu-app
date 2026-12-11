import styles from "./landing.module.css";

/*
  Isometric illustrations for the feature list (landing page).
  Line art in brand colours: white tops, Mist sides, an Ink outline and a hard Ink shadow.
  Sky Blue marks the one part that matters in each scene. Colours come from the --iso-*
  variables on .art (landing.module.css), which point at the brand tokens.
  The geometry is a true isometric projection (30 degrees); keep that when you edit a scene.
  All four are decorative: the text beside them says the same thing.
*/

export function DeckArt() {
  return (
      <svg className={styles.iso} viewBox="0 0 200 120" aria-hidden="true">
      <polygon points="97.0,48.0 152.4,80.0 97.0,112.0 41.6,80.0" fill="var(--iso-sh)" />
      <polygon points="44.6,74.0 100.0,106.0 100.0,101.0 44.6,69.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,106.0 155.4,74.0 155.4,69.0 100.0,101.0" fill="var(--iso-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,37.0 155.4,69.0 100.0,101.0 44.6,69.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
      <line x1="87.9" y1="64.0" x2="87.9" y2="59.0" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="108.7" y1="76.0" x2="108.7" y2="71.0" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinecap="round" />
      <g className={styles.f}>
      <polygon points="77.5,53.0 119.1,77.0 119.1,39.0 77.5,15.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="119.1,77.0 122.5,75.0 122.5,37.0 119.1,39.0" fill="var(--iso-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="80.9,13.0 122.5,37.0 119.1,39.0 77.5,15.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
      <line x1="82.7" y1="27.0" x2="103.5" y2="39.0" stroke="var(--iso-accent)" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="82.7" y1="35.0" x2="112.1" y2="52.0" stroke="var(--iso-ink)" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="82.7" y1="41.0" x2="106.9" y2="55.0" stroke="var(--iso-ink)" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="82.7" y1="47.0" x2="110.4" y2="63.0" stroke="var(--iso-ink)" strokeWidth="1.3" strokeLinecap="round" />
      </g>
      <path className={styles.tw} d="M38,26 L41.2,30 L38,34 L34.8,30 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" />
      <path className={styles.tw} d="M168,36.5 L170.8,40 L168,43.5 L165.2,40 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDelay: "1.1s" }} />
      </svg>
  );
}

export function AudienceArt() {
  return (
      <svg className={styles.iso} viewBox="0 0 200 120" aria-hidden="true">
      <polygon points="97.0,48.0 152.4,80.0 97.0,112.0 41.6,80.0" fill="var(--iso-sh)" />
      <polygon points="44.6,74.0 100.0,106.0 100.0,101.0 44.6,69.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,106.0 155.4,74.0 155.4,69.0 100.0,101.0" fill="var(--iso-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,37.0 155.4,69.0 100.0,101.0 44.6,69.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M60.8,55.0 L60.8,69.0 A9.8,5.7 0 0 0 80.4,69.0 L80.4,55.0 Z" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="70.6" cy="55.0" rx="9.8" ry="5.7" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" />
      <circle cx="70.6" cy="46.0" r="7" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.6" />
      <path d="M119.6,55.0 L119.6,69.0 A9.8,5.7 0 0 0 139.2,69.0 L139.2,55.0 Z" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="129.4" cy="55.0" rx="9.8" ry="5.7" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" />
      <circle cx="129.4" cy="46.0" r="7" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.6" />
      <g className={styles.f}>
      <path d="M90.2,55.0 L90.2,69.0 A9.8,5.7 0 0 0 109.8,69.0 L109.8,55.0 Z" fill="var(--iso-accent-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="100.0" cy="55.0" rx="9.8" ry="5.7" fill="var(--iso-accent)" stroke="var(--iso-rim)" strokeWidth="1.6" />
      <circle cx="100.0" cy="46.0" r="7" fill="var(--iso-accent)" stroke="var(--iso-ink)" strokeWidth="1.6" />
      </g>
      <path className={styles.tw} d="M30,22 L33.2,26 L30,30 L26.8,26 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" />
      <path className={styles.tw} d="M172,26.5 L174.8,30 L172,33.5 L169.2,30 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDelay: "1s" }} />
      </svg>
  );
}

export function FeedbackArt() {
  return (
      <svg className={styles.iso} viewBox="0 0 200 120" aria-hidden="true">
      <polygon points="97.0,48.0 152.4,80.0 97.0,112.0 41.6,80.0" fill="var(--iso-sh)" />
      <polygon points="44.6,74.0 100.0,106.0 100.0,101.0 44.6,69.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,106.0 155.4,74.0 155.4,69.0 100.0,101.0" fill="var(--iso-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,37.0 155.4,69.0 100.0,101.0 44.6,69.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="61.9,69.0 72.3,75.0 72.3,61.0 61.9,55.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="72.3,75.0 82.7,69.0 82.7,55.0 72.3,61.0" fill="var(--iso-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="72.3,49.0 82.7,55.0 72.3,61.0 61.9,55.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="89.6,69.0 100.0,75.0 100.0,49.0 89.6,43.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,75.0 110.4,69.0 110.4,43.0 100.0,49.0" fill="var(--iso-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,37.0 110.4,43.0 100.0,49.0 89.6,43.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
      <g className={styles.f}>
      <polygon points="117.3,69.0 127.7,75.0 127.7,35.0 117.3,29.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="127.7,75.0 138.1,69.0 138.1,29.0 127.7,35.0" fill="var(--iso-accent-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="127.7,23.0 138.1,29.0 127.7,35.0 117.3,29.0" fill="var(--iso-accent)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      <path className={styles.tw} d="M166,22.5 L168.8,26 L166,29.5 L163.2,26 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDelay: "0.8s" }} />
      <path className={styles.tw} d="M34,30.8 L36.6,34 L34,37.2 L31.4,34 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDelay: "1.6s" }} />
      </svg>
  );
}

export function PrivateArt() {
  return (
      <svg className={styles.iso} viewBox="0 0 200 120" aria-hidden="true">
      <polygon points="97.0,48.0 152.4,80.0 97.0,112.0 41.6,80.0" fill="var(--iso-sh)" />
      <polygon points="44.6,74.0 100.0,106.0 100.0,101.0 44.6,69.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,106.0 155.4,74.0 155.4,69.0 100.0,101.0" fill="var(--iso-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="100.0,37.0 155.4,69.0 100.0,101.0 44.6,69.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
      <g className={styles.f}>
      <path d="M93.5,35.2 L93.5,28.2 L93.5,28.2 L93.8,26.0 L94.6,24.1 L95.9,22.9 L97.6,22.4 L99.6,22.6 L101.7,23.5 L103.9,25.1 L105.8,27.1 L107.5,29.6 L108.9,32.4 L109.7,35.1 L110.0,37.8 L110.0,44.8" fill="none" stroke="var(--iso-ink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M93.5,35.2 L93.5,28.2 L93.5,28.2 L93.8,26.0 L94.6,24.1 L95.9,22.9 L97.6,22.4 L99.6,22.6 L101.7,23.5 L103.9,25.1 L105.8,27.1 L107.5,29.6 L108.9,32.4 L109.7,35.1 L110.0,37.8 L110.0,44.8" fill="none" stroke="var(--iso-top)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <polygon points="85.3,58.5 111.3,73.5 111.3,49.5 85.3,34.5" fill="var(--iso-accent)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="111.3,73.5 118.2,69.5 118.2,45.5 111.3,49.5" fill="var(--iso-accent-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="92.2,30.5 118.2,45.5 111.3,49.5 85.3,34.5" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="98.3" cy="51.6" r="2.6" fill="var(--iso-ink)" />
      <line x1="98.3" y1="51.6" x2="98.3" y2="58.6" stroke="var(--iso-ink)" strokeWidth="2.2" strokeLinecap="round" />
      </g>
      <path className={styles.tw} d="M40,28 L43.2,32 L40,36 L36.8,32 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" />
      <path className={styles.tw} d="M164,40.5 L166.8,44 L164,47.5 L161.2,44 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDelay: "1.3s" }} />
      </svg>
  );
}
