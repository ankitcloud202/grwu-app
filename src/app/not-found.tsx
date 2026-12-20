import type { Metadata } from "next";
import Link from "next/link";
import { StatusPage, statusStyles as styles } from "@/components/app/StatusPage";

export const metadata: Metadata = { title: "Page not found · GRWU" };

/* Shown for any address the app does not have. */
export default function NotFound() {
  return (
    <StatusPage
      code="404"
      title={
        <>
          This room does not <em>exist</em>.
        </>
      }
      actions={
        <>
          <Link className={styles.primary} href="/dashboard">
            Go to your dashboard
          </Link>
          <Link className={styles.secondary} href="/">
            Home
          </Link>
        </>
      }
    >
      The link may be old, or the address may have a typing mistake.
    </StatusPage>
  );
}
