import type { Metadata } from "next";
import { JoinTeam } from "@/components/team/JoinTeam";

export const metadata: Metadata = { title: "Join a team · GRWU" };

export default function JoinPage() {
  return <JoinTeam />;
}
