"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "@phosphor-icons/react";
import { LiquidGlass } from "@/components/brand/LiquidGlass";
import styles from "./AuthVisual.module.css";

/** Top link on the brand panel: points to the other auth page. */
export function AuthSwitch() {
  const onSignUp = usePathname()?.startsWith("/sign-up");
  return (
    <Link className={styles.switch} href={onSignUp ? "/sign-in" : "/sign-up"}>
      <LiquidGlass bezel={14} strength={24} />
      <span className={styles.switchIcon}>
        <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
      </span>
      {onSignUp ? "Sign in" : "Create an account"}
    </Link>
  );
}
