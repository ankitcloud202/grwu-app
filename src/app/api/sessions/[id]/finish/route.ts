import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { finishSession } from "@/lib/server/sessions";

export const POST = handle(async (_request: Request, ctx: RouteContext<"/api/sessions/[id]/finish">) =>
  finishSession(await requireUser(), (await ctx.params).id),
);
