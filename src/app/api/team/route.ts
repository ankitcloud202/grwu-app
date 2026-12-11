import { requireUser } from "@/lib/server/auth";
import { body, handle } from "@/lib/server/http";
import { myTeam, renameTeam } from "@/lib/server/team";

export const GET = handle(async () => myTeam(await requireUser()));

export const PATCH = handle(async (request: Request) => {
  const { name } = await body<{ name: string }>(request);
  return renameTeam(await requireUser(), name);
});
