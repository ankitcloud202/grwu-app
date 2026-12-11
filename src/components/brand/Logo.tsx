type LogoMarkProps = {
  size?: number;
  className?: string;
  /** "onDark" (default) uses White bars; "onLight" swaps them to Ink for white backgrounds. */
  variant?: "onDark" | "onLight";
};

/** The GRWU mark: four rounded bars like a voice waveform. See branding/BRAND.md. */
export function LogoMark({ size = 26, className, variant = "onDark" }: LogoMarkProps) {
  const base = variant === "onLight" ? "var(--grwu-ink)" : "var(--grwu-white)";
  return (
    <svg
      viewBox="0 0 26 26"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="9" width="3.2" height="8" rx="1.6" fill={base} />
      <rect x="8.6" y="5" width="3.2" height="16" rx="1.6" fill={base} />
      <rect x="14.2" y="2" width="3.2" height="22" rx="1.6" fill="var(--grwu-pink)" />
      <rect x="19.8" y="7" width="3.2" height="12" rx="1.6" fill="var(--grwu-sky)" />
    </svg>
  );
}
