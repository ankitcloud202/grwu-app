import { setAccountActive } from "@/lib/server/admin";
import { requireUser } from "@/lib/server/auth";
import { body, handle, sameSiteJson } from "@/lib/server/http";

/** Activates or deactivates an account: `{ "active": boolean }`. Admins only. */
export const PATCH = handle(async (request: Request, ctx: RouteContext<"/api/admin/users/[id]">) => {
  const caller = await requireUser();
  sameSiteJson(request);
  const { active } = await body<{ active: boolean }>(request);
  return setAccountActive(caller, (await ctx.params).id, active);
});
