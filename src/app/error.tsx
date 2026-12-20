"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { StatusPage, statusStyles as styles } from "@/components/app/StatusPage";

/*
  The error boundary for every page. It catches what a page did not handle itself, so nobody
  sees a blank screen. The details go to the console (and the server log, by error.digest);
  the person sees one calm line and a way to try again.
*/
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      code="Something went wrong"
      title={
        <>
          That did not go to <em>plan</em>.
        </>
      }
      actions={
        <>
          <button type="button" className={styles.primary} onClick={() => retry()}>
            Try again
          </button>
          <Link className={styles.secondary} href="/dashboard">
            Go to your dashboard
          </Link>
        </>
      }
    >
      The problem is on our side, and your rehearsals are safe. Try again in a moment.
    </StatusPage>
  );
}
