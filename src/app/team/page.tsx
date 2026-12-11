import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { TeamView } from "@/components/team/TeamView";

export const metadata: Metadata = { title: "Team · GRWU" };

export default function TeamPage() {
  return (
    <AppShell>
      <TeamView />
    </AppShell>
  );
}
