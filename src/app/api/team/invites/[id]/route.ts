import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { revokeInvite } from "@/lib/server/team";

export const DELETE = handle(async (_request: Request, ctx: RouteContext<"/api/team/invites/[id]">) =>
  revokeInvite(await requireUser(), (await ctx.params).id),
);
