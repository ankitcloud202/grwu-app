"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { useProfile } from "@/components/auth/UserMenu";

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  /** Where a signed-out visitor goes (the sign-up or sign-in page). */
  href: string;
  /** Where a signed-in user goes instead. */
  signedInHref: string;
};

/*
  A landing page link that knows about sign-in. The page is static, so it starts as the
  signed-out link and switches when the session check finishes.
*/
export function AuthLink({ href, signedInHref, children, ...rest }: Props) {
  const signedIn = !!useProfile();
  return (
    <Link href={signedIn ? signedInHref : href} {...rest}>
      {children}
    </Link>
  );
}
