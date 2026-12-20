"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import "../../branding/tokens.css";
import "./globals.css";
import { StatusPage, statusStyles as styles } from "@/components/app/StatusPage";

/*
  The last line of defence: an error in the root layout itself. It replaces the layout, so it
  brings its own <html>, <body> and styles (error.tsx covers everything below the layout).
*/
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <title>Something went wrong · GRWU</title>
        <StatusPage
          code="Something went wrong"
          title={
            <>
              That did not go to <em>plan</em>.
            </>
          }
          actions={
            <button type="button" className={styles.primary} onClick={() => retry()}>
              Try again
            </button>
          }
        >
          The problem is on our side, and your rehearsals are safe. Try again in a moment.
        </StatusPage>
      </body>
    </html>
  );
}
