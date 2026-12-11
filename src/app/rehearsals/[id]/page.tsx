import { Suspense } from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { RehearsalDetail } from "@/components/rehearsal/RehearsalDetail";

export const metadata: Metadata = { title: "Rehearsal · GRWU" };

export default function RehearsalPage() {
  return (
    <AppShell>
      <Suspense fallback={<p>Loading…</p>}>
        <RehearsalDetail />
      </Suspense>
    </AppShell>
  );
}
