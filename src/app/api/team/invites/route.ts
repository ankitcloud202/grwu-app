import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { createInvite } from "@/lib/server/team";

export const POST = handle(async () => createInvite(await requireUser()));
