import type { Metadata } from "next";
import { DashboardHome } from "@/components/dashboard/DashboardHome";

export const metadata: Metadata = {
  title: "Dashboard · GRWU",
};

/** Protected by src/proxy.ts. Placeholder until the rehearsal screens are built. */
export default function DashboardPage() {
  return <DashboardHome />;
}
