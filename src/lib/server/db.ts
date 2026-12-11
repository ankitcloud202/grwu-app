import "server-only";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { env } from "./env";

/*
  service_role client for server code. It is signed with the Amplify environment role
  (amplifygen3:Connect) and bypasses row level security, so every route checks the caller
  before it reads or writes. Never import this from browser code.
*/
let client: ReturnType<typeof createClient> | undefined;

export function adminDb() {
  client ??= createClient(env.backendUrl, { awsCredentialsProvider: fromNodeProviderChain() });
  return client;
}

/** Throws the Data API error, if any, and returns the data. */
export function must<T>(result: { data: T | null; error: { message: string; code?: string } | null }, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.code ?? ""} ${result.error.message}`);
  return result.data as T;
}
