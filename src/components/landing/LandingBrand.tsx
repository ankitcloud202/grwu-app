import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { newsreader } from "./fonts";
import styles from "./LandingBrand.module.css";

/*
  The logo on the public pages: the parrot in a round Sky Blue tile and the name in Newsreader,
  so it sits with the landing page's headlines, clock and round portraits. The app keeps the square tile.
  It brings its own font, because the legal pages use it outside the landing theme.
*/
export function LandingBrand({ className = "" }: { className?: string }) {
  return (
    <Link className={`${newsreader.variable} ${styles.brand} ${className}`} href="/" aria-label="GRWU home">
      <span className={styles.tile}>
        <LogoMark variant="onLight" size={40} />
      </span>
      <span className={styles.name}>GRWU</span>
    </Link>
  );
}
