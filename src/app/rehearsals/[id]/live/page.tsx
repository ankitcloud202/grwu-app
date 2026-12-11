import { Suspense } from "react";
import type { Metadata } from "next";
import { LiveRehearsal } from "@/components/rehearsal/LiveRehearsal";

export const metadata: Metadata = { title: "Live rehearsal · GRWU" };

export default function LivePage() {
  return (
    <Suspense fallback={null}>
      <LiveRehearsal />
    </Suspense>
  );
}
