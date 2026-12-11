import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { startSession } from "@/lib/server/sessions";

export const POST = handle(async (_request: Request, ctx: RouteContext<"/api/rehearsals/[id]/sessions">) =>
  startSession(await requireUser(), (await ctx.params).id),
);
