"use client";

import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { useProfile } from "@/components/auth/UserMenu";

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  /** Where a signed-out visitor goes (the sign-up or sign-in page). */
  href: string;
  /** Where a signed-in user goes instead. */
  signedInHref: string;
  /** Content for a signed-in user, when the label must change too. */
  signedInChildren?: ReactNode;
};

/*
  A landing page link that knows about sign-in. The page is static, so it starts as the
  signed-out link and switches when the session check finishes.
*/
export function AuthLink({ href, signedInHref, signedInChildren, children, ...rest }: Props) {
  const signedIn = !!useProfile();
  return (
    <Link href={signedIn ? signedInHref : href} {...rest}>
      {signedIn && signedInChildren !== undefined ? signedInChildren : children}
    </Link>
  );
}
