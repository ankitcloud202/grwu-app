import { requestActivation } from "@/lib/server/admin";
import { body, handle, sameSiteJson } from "@/lib/server/http";

/**
 * A deactivated person asks to be activated again. Public, because they cannot have a session:
 * the email and password prove who is asking, the same as at sign-in.
 */
export const POST = handle(async (request: Request) => {
  sameSiteJson(request);
  const { email, password } = await body<{ email: string; password: string }>(request);
  return requestActivation(email, password);
});
