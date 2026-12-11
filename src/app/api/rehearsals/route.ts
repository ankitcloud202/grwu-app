import { requireUser } from "@/lib/server/auth";
import { body, handle } from "@/lib/server/http";
import { createRehearsal } from "@/lib/server/rehearsals";

export const POST = handle(async (request: Request) => createRehearsal(await requireUser(), await body(request)));
