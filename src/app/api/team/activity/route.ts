import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { teamActivity } from "@/lib/server/team";

export const GET = handle(async () => teamActivity(await requireUser()));
