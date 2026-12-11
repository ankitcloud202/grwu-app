import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { NewRehearsal } from "@/components/rehearsal/NewRehearsal";

export const metadata: Metadata = { title: "New rehearsal · GRWU" };

export default function NewRehearsalPage() {
  return (
    <AppShell>
      <NewRehearsal />
    </AppShell>
  );
}
