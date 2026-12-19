import { requireUser } from "@/lib/server/auth";
import { body, handle } from "@/lib/server/http";
import { setShared } from "@/lib/server/shared";

export const PATCH = handle(async (request: Request, ctx: RouteContext<"/api/rehearsals/[id]/share">) => {
  const { shared } = await body<{ shared: boolean }>(request);
  return setShared(await requireUser(), (await ctx.params).id, shared);
});
