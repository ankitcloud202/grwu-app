import "server-only";
import { cookies } from "next/headers";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { env } from "./env";
import { ApiError } from "./http";

export type Caller = { id: string; email: string; emailVerified: boolean; name: string };

/**
 * The signed-in user of this request, read from the session cookie that the browser client
 * keeps (`sessionStore: 'cookie'`, src/lib/backend.ts). The backend checks the session.
 */
export async function currentUser(): Promise<Caller | null> {
  const auth = createServerAuth({
    baseUrl: `${env.backendUrl}/auth`,
    publishableKey: env.publishableKey,
    cookies: await cookies(),
  });
  const { data } = await auth.getUser();
  const user = data.user;
  if (!user) return null;
  return { id: user.id, email: user.email ?? "", emailVerified: user.emailVerified === true, name: user.name ?? "" };
}

export async function requireUser(): Promise<Caller> {
  const user = await currentUser();
  if (!user) throw new ApiError("SIGNED_OUT", "Sign in again to continue.", 401);
  return user;
}
