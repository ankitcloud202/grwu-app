"use client";

import { createClient } from "@aws-amplifygen3/backend-client-js";

/*
  The Amplify Gen 3 backend client for browser code: sign-in (/auth) and the Data API (/rest).
  sessionStore 'cookie' keeps the session in a cookie on the app's own host, so server routes
  can read the signed-in user with createServerAuth (src/lib/server/auth.ts).
  Call it only from effects and event handlers, never while a page renders on the server.
*/
let client: ReturnType<typeof createClient> | undefined;

export function backend() {
  client ??= createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, {
    auth: { sessionStore: "cookie" },
  });
  return client;
}

/** The signed-in user, or null. */
export async function currentUser() {
  const { data } = await backend().auth.getSession();
  return data.session?.user ?? null;
}

/** Throws the Data API error, if any, and returns the rows. */
export function rows<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}
