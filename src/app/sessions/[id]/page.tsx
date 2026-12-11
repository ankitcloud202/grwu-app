import { Suspense } from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { FeedbackView } from "@/components/feedback/FeedbackView";

export const metadata: Metadata = { title: "Feedback · GRWU" };

export default function SessionPage() {
  return (
    <AppShell>
      <Suspense fallback={<p>Loading…</p>}>
        <FeedbackView />
      </Suspense>
    </AppShell>
  );
}
