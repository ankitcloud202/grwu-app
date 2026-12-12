"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserMenu, useProfile } from "@/components/auth/UserMenu";
import { LogoMark } from "@/components/brand/Logo";
import styles from "./app.module.css";

/* The signed-in navigation. The landing navbar shows the same links to a signed-in user. */
export const APP_NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/rehearsals/new", label: "New rehearsal" },
  { href: "/team", label: "Team" },
];

/** Layout for signed-in pages: top bar with navigation and sign out, white page below. */
function NavLinks({ current }: { current?: string | null }) {
  return (
    <>
      {APP_NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={current === n.href ? "page" : undefined}>
          {n.label}
        </Link>
      ))}
    </>
  );
}

// usePathname suspends on dynamic routes, so the active state streams in after prerender.
function ActiveNavLinks() {
  return <NavLinks current={usePathname()} />;
}

/** mainClassName adds to the main area's own class, for a page that needs a different frame. */
export function AppShell({ children, mainClassName }: { children: ReactNode; mainClassName?: string }) {
  const profile = useProfile();

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <Link className={styles.logo} href="/" aria-label="GRWU home">
          <LogoMark variant="onLight" />
          GRWU
        </Link>
        <nav className={styles.nav} aria-label="App">
          <Suspense fallback={<NavLinks />}>
            <ActiveNavLinks />
          </Suspense>
        </nav>
        <div className={styles.userSlot}>
          {profile && <UserMenu profile={profile} afterSignOut="/sign-in" signOutClassName={styles.ghostBtn} compactSignOut />}
        </div>
      </header>
      <main className={mainClassName ? `${styles.main} ${mainClassName}` : styles.main}>{children}</main>
    </div>
  );
}
