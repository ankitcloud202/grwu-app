import { Suspense } from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { DashboardHome, DashboardSkeleton } from "@/components/dashboard/DashboardHome";

export const metadata: Metadata = {
  title: "Dashboard · GRWU",
};

/*
  Protected by src/proxy.ts. The shell and the skeleton are sent at once; the dashboard itself is
  read on the server and streams into the same response, so the browser makes no extra calls.
*/
export default function DashboardPage() {
  return (
    <AppShell>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardHome />
      </Suspense>
    </AppShell>
  );
}
