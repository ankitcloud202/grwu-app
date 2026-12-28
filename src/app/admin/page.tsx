import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminView } from "@/components/admin/AdminView";

// The title is sent before the access check, so it does not say what this page is.
export const metadata: Metadata = {
  title: "GRWU",
  robots: { index: false, follow: false },
};

/* Nothing is sent to the browser until the server has checked who is asking. */
export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <AdminView />
    </Suspense>
  );
}
