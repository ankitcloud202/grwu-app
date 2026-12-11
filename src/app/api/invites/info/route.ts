import { body, handle } from "@/lib/server/http";
import { inviteInfo } from "@/lib/server/team";

/* Public: the join page asks which team a link is for before the visitor signs in. */
export const POST = handle(async (request: Request) => {
  const { token } = await body<{ token: string }>(request);
  return inviteInfo(token);
});
