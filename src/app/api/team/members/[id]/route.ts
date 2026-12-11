import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { removeMember } from "@/lib/server/team";

export const DELETE = handle(async (_request: Request, ctx: RouteContext<"/api/team/members/[id]">) =>
  removeMember(await requireUser(), (await ctx.params).id),
);
