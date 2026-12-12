import { requireUser } from "@/lib/server/auth";
import { body, handle } from "@/lib/server/http";
import { intakeRehearsal } from "@/lib/server/rehearsals";

/*
  The "Prep me" box, one step at a time: Claude either asks a few questions as a form
  ({ status: "ask", questions }) or builds the brief and saves it ({ status: "created", id }).
*/
export const POST = handle(async (request: Request) => intakeRehearsal(await requireUser(), await body(request)));
