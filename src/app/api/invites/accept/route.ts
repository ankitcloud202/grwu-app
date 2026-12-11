import { requireUser } from "@/lib/server/auth";
import { body, handle } from "@/lib/server/http";
import { acceptInvite } from "@/lib/server/team";

export const POST = handle(async (request: Request) => {
  const { token } = await body<{ token: string }>(request);
  return acceptInvite(await requireUser(), token);
});
