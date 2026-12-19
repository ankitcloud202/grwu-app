import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { teamShared } from "@/lib/server/shared";

export const GET = handle(async () => teamShared(await requireUser()));
