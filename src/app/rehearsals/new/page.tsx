import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { RehearsalComposer } from "@/components/rehearsal/RehearsalComposer";

export const metadata: Metadata = { title: "New rehearsal · GRWU" };

export default function NewRehearsalPage() {
  return (
    <AppShell>
      <RehearsalComposer />
    </AppShell>
  );
}
