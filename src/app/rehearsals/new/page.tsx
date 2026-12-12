import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { RehearsalComposer } from "@/components/rehearsal/RehearsalComposer";
import composer from "@/components/rehearsal/composer.module.css";

export const metadata: Metadata = { title: "New rehearsal · GRWU" };

export default function NewRehearsalPage() {
  return (
    <AppShell mainClassName={composer.chatMain}>
      <RehearsalComposer />
    </AppShell>
  );
}
