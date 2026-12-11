import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { makePlan } from "@/lib/server/rehearsals";

export const POST = handle(async (_request: Request, ctx: RouteContext<"/api/rehearsals/[id]/plan">) =>
  makePlan(await requireUser(), (await ctx.params).id),
);
