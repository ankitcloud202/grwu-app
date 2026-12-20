import styles from "./landing.module.css";

/*
  Isometric illustrations for the landing page: the feature list and the use-case cards.
  Pencil-sketch line art in brand colours: white tops, hatched Mist sides, an Ink outline and a
  hard Ink shadow. Sky Blue marks the one part that matters in each scene. Colours come from the
  --iso-* variables (landing.module.css), which point at the brand tokens.
  Each scene has its own <defs>: a hatch pattern and a light turbulence filter that makes the
  lines wobble like pencil. Ids are per scene, so a scene used twice on a page is still valid.
  The geometry is a true isometric projection (30 degrees); keep that when you edit a scene.
  All scenes are decorative: the text beside them says the same thing.
*/

export function PresentationArt() {
  return (
    <svg className={styles.iso} viewBox="0 0 200 120" aria-hidden="true">
    <defs>
    <pattern id="grwu-hatch-talk" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
    <rect width="4" height="4" fill="var(--iso-side)" />
    <line x1="0" y1="0" x2="0" y2="4" stroke="var(--iso-ink)" strokeWidth="0.7" strokeOpacity="0.45" />
    </pattern>
    <filter id="grwu-sketch-talk" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="40" result="noise" />
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    </defs>
    <g filter="url(#grwu-sketch-talk)">
    <polygon points="97.0,48.0 152.4,80.0 97.0,112.0 41.6,80.0" fill="var(--iso-sh)" />
    <polygon points="44.6,74.0 100.0,106.0 100.0,101.0 44.6,69.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="100.0,106.0 155.4,74.0 155.4,69.0 100.0,101.0" fill="url(#grwu-hatch-talk)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="100.0,37.0 155.4,69.0 100.0,101.0 44.6,69.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
    <line x1="104.3" y1="52.5" x2="104.3" y2="45.5" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinecap="round" />
    <line x1="121.7" y1="62.5" x2="121.7" y2="55.5" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinecap="round" />
    <g className={styles.f}>
    <polygon points="93.9,39.5 130.3,60.5 130.3,28.5 93.9,7.5" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="130.3,60.5 132.9,59.0 132.9,27.0 130.3,28.5" fill="url(#grwu-hatch-talk)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="96.5,6.0 132.9,27.0 130.3,28.5 93.9,7.5" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
    <line x1="98.3" y1="16.0" x2="115.6" y2="26.0" stroke="var(--iso-accent)" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="98.3" y1="23.0" x2="123.4" y2="37.5" stroke="var(--iso-ink)" strokeWidth="1.3" strokeLinecap="round" />
    <line x1="98.3" y1="29.0" x2="118.2" y2="40.5" stroke="var(--iso-ink)" strokeWidth="1.3" strokeLinecap="round" />
    <line x1="98.3" y1="35.0" x2="121.7" y2="48.5" stroke="var(--iso-ink)" strokeWidth="1.3" strokeLinecap="round" />
    </g>
    <polygon points="84.4,80.0 96.5,87.0 96.5,67.0 84.4,60.0" fill="var(--iso-accent)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="96.5,87.0 106.9,81.0 106.9,61.0 96.5,67.0" fill="var(--iso-accent-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="94.8,54.0 106.9,61.0 96.5,67.0 84.4,60.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="80.9,60.0 96.5,69.0 96.5,66.0 80.9,57.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="96.5,69.0 110.4,61.0 110.4,58.0 96.5,66.0" fill="url(#grwu-hatch-talk)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="94.8,49.0 110.4,58.0 96.5,66.0 80.9,57.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
    <path className={styles.tw} d="M36,24 L39.2,28 L36,32 L32.8,28 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" />
    <path className={styles.tw} d="M166,30.5 L168.8,34 L166,37.5 L163.2,34 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDelay: "1.2s" }} />
    </g>
    </svg>
  );
}

export function CallArt() {
  return (
    <svg className={styles.iso} viewBox="0 0 200 120" aria-hidden="true">
    <defs>
    <pattern id="grwu-hatch-call" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
    <rect width="4" height="4" fill="var(--iso-side)" />
    <line x1="0" y1="0" x2="0" y2="4" stroke="var(--iso-ink)" strokeWidth="0.7" strokeOpacity="0.45" />
    </pattern>
    <filter id="grwu-sketch-call" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="24" result="noise" />
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    </defs>
    <g filter="url(#grwu-sketch-call)">
    <polygon points="97.0,48.0 152.4,80.0 97.0,112.0 41.6,80.0" fill="var(--iso-sh)" />
    <polygon points="44.6,74.0 100.0,106.0 100.0,101.0 44.6,69.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="100.0,106.0 155.4,74.0 155.4,69.0 100.0,101.0" fill="url(#grwu-hatch-call)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="100.0,37.0 155.4,69.0 100.0,101.0 44.6,69.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="85.3,63.5 104.3,74.5 104.3,34.5 85.3,23.5" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="104.3,74.5 108.7,72.0 108.7,32.0 104.3,34.5" fill="url(#grwu-hatch-call)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="89.6,21.0 108.7,32.0 104.3,34.5 85.3,23.5" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
    <line x1="88.7" y1="30.5" x2="100.9" y2="37.5" stroke="var(--iso-ink)" strokeWidth="1.3" strokeLinecap="round" />
    <line x1="92.2" y1="63.5" x2="97.4" y2="66.5" stroke="var(--iso-ink)" strokeWidth="1.8" strokeLinecap="round" />
    <g className={styles.f}>
    <path d="M126.8,26.5 L119.8,34.5 L132.8,24.5 Z" fill="var(--iso-accent)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="121.7,23.5 145.9,37.5 145.9,21.5 121.7,7.5" fill="var(--iso-accent)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="145.9,37.5 148.5,36.0 148.5,20.0 145.9,21.5" fill="var(--iso-accent-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="124.2,6.0 148.5,20.0 145.9,21.5 121.7,7.5" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="127.7" cy="19.0" r="1.9" fill="var(--iso-top)" />
    <circle cx="133.8" cy="22.5" r="1.9" fill="var(--iso-top)" />
    <circle cx="139.8" cy="26.0" r="1.9" fill="var(--iso-top)" />
    </g>
    <path className={styles.tw} d="M38,32 L41.2,36 L38,40 L34.8,36 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" />
    <path className={styles.tw} d="M164,48.5 L166.8,52 L164,55.5 L161.2,52 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDelay: "1.4s" }} />
    </g>
    </svg>
  );
}

export function DryRunArt() {
  return (
    <svg className={styles.iso} viewBox="0 0 200 120" aria-hidden="true">
    <defs>
    <pattern id="grwu-hatch-dryrun" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
    <rect width="4" height="4" fill="var(--iso-side)" />
    <line x1="0" y1="0" x2="0" y2="4" stroke="var(--iso-ink)" strokeWidth="0.7" strokeOpacity="0.45" />
    </pattern>
    <filter id="grwu-sketch-dryrun" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="94" result="noise" />
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    </defs>
    <g filter="url(#grwu-sketch-dryrun)">
    <polygon points="97.0,48.0 152.4,80.0 97.0,112.0 41.6,80.0" fill="var(--iso-sh)" />
    <polygon points="44.6,74.0 100.0,106.0 100.0,101.0 44.6,69.0" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="100.0,106.0 155.4,74.0 155.4,69.0 100.0,101.0" fill="url(#grwu-hatch-dryrun)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="100.0,37.0 155.4,69.0 100.0,101.0 44.6,69.0" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M73.6,50.0 L73.6,60.0 A7.3,4.2 0 0 0 88.3,60.0 L88.3,50.0 Z" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <ellipse cx="80.9" cy="50.0" rx="7.3" ry="4.2" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" />
    <circle cx="80.9" cy="44.0" r="5" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.6" />
    <path d="M111.7,50.0 L111.7,60.0 A7.3,4.2 0 0 0 126.4,60.0 L126.4,50.0 Z" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <ellipse cx="119.1" cy="50.0" rx="7.3" ry="4.2" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" />
    <circle cx="119.1" cy="44.0" r="5" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.6" />
    <path d="M96.3,61.0 L96.3,69.0 A3.7,2.1 0 0 0 103.7,69.0 L103.7,61.0 Z" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <ellipse cx="100.0" cy="61.0" rx="3.7" ry="2.1" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" />
    <path d="M81.6,58.0 L81.6,61.0 A18.4,10.6 0 0 0 118.4,61.0 L118.4,58.0 Z" fill="var(--iso-left)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <ellipse cx="100.0" cy="58.0" rx="18.4" ry="10.6" fill="var(--iso-top)" stroke="var(--iso-rim)" strokeWidth="1.6" />
    <polygon points="96.5,54.0 103.5,58.0 96.5,62.0 89.6,58.0" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.2" strokeLinejoin="round" />
    <g className={styles.f}>
    <path d="M92.7,77.0 L92.7,87.0 A7.3,4.2 0 0 0 107.3,87.0 L107.3,77.0 Z" fill="var(--iso-accent-side)" stroke="var(--iso-ink)" strokeWidth="1.6" strokeLinejoin="round" />
    <ellipse cx="100.0" cy="77.0" rx="7.3" ry="4.2" fill="var(--iso-accent)" stroke="var(--iso-rim)" strokeWidth="1.6" />
    <circle cx="100.0" cy="71.0" r="5" fill="var(--iso-accent)" stroke="var(--iso-ink)" strokeWidth="1.6" />
    </g>
    <path className={styles.tw} d="M34,26 L37.2,30 L34,34 L30.8,30 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" />
    <path className={styles.tw} d="M168,34.5 L170.8,38 L168,41.5 L165.2,38 Z" fill="var(--iso-top)" stroke="var(--iso-ink)" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDelay: "1s" }} />
    </g>
    </svg>
  );
}
