import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { AppShell } from "@/components/app/AppShell";
import { Greeting } from "@/components/rehearsal/Greeting";
import { RehearsalComposer } from "@/components/rehearsal/RehearsalComposer";
import composer from "@/components/rehearsal/composer.module.css";
import { currentUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "New rehearsal · GRWU" };

/* The user's name comes with the page, so the greeting needs no extra round trip. */
async function SignedInGreeting() {
  await connection();
  const user = await currentUser().catch(() => null);
  return <Greeting name={user?.name} />;
}

export default function NewRehearsalPage() {
  return (
    <AppShell mainClassName={composer.chatMain}>
      <RehearsalComposer
        greeting={
          <Suspense fallback={<Greeting />}>
            <SignedInGreeting />
          </Suspense>
        }
      />
    </AppShell>
  );
}
