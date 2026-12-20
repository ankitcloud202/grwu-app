"use client";

import { useEffect } from "react";
import { currentUser } from "@/lib/backend";

const AUTH_PAGES = ["/sign-in", "/sign-up", "/forgot-password"];

/*
  Someone who is already signed in has no use for the sign-in or sign-up page: send them to the
  app. src/proxy.ts does the same on the server; this covers a page that came from a cache.
  It checks once, when the auth layout first loads, so it never interrupts sign-up: the second
  step of sign-up is signed in, and the email link returns to /sign-up?verified=1.
*/
export function SignedInRedirect() {
  useEffect(() => {
    const { pathname, search } = window.location;
    const params = new URLSearchParams(search);
    if (!AUTH_PAGES.includes(pathname) || params.has("verified")) return;
    currentUser()
      .then((user) => {
        if (!user) return;
        const next = params.get("next") ?? "";
        // Only a path on this site: never an outside address.
        window.location.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
      })
      .catch(() => undefined);
  }, []);
  return null;
}
