import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { practiseShared } from "@/lib/server/shared";

export const POST = handle(async (_request: Request, ctx: RouteContext<"/api/team/rehearsals/[id]/practise">) =>
  practiseShared(await requireUser(), (await ctx.params).id),
);
