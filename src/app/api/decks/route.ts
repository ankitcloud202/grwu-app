import { requireUser } from "@/lib/server/auth";
import { body, handle } from "@/lib/server/http";
import { deckUpload } from "@/lib/server/rehearsals";

/* A presigned S3 PUT: the deck goes from the browser to the bucket, not through the app. */
export const POST = handle(async (request: Request) => {
  const { fileName } = await body<{ fileName: string }>(request);
  return deckUpload(await requireUser(), fileName);
});
