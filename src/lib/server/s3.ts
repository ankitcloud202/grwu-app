import "server-only";
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client, NoSuchKey } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "./env";

/*
  One bucket (S3 integration, BUCKET_NAME):
  - decks/{userId}/{file}       uploaded by the browser with a presigned PUT, read by make-plan
  - briefs/{sessionId}.json     written by start-session, read by the voice agent
  - transcripts/{sessionId}.json written by the voice agent, read by finish-session
*/
const s3 = new S3Client({ region: process.env.BUCKET_REGION ?? env.aiRegion });

export const MAX_DECK_BYTES = 20 * 1024 * 1024;

export async function deckUploadUrl(key: string, contentType: string) {
  return getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: env.bucket, Key: key, ContentType: contentType }),
    { expiresIn: 300 },
  );
}

export async function readBytes(key: string): Promise<Uint8Array> {
  const head = await s3.send(new HeadObjectCommand({ Bucket: env.bucket, Key: key }));
  if ((head.ContentLength ?? 0) > MAX_DECK_BYTES) throw new Error("The deck is larger than 20 MB.");
  const obj = await s3.send(new GetObjectCommand({ Bucket: env.bucket, Key: key }));
  return obj.Body!.transformToByteArray();
}

/** Parsed JSON object, or null when the key does not exist (yet). */
export async function readJson<T>(key: string): Promise<T | null> {
  try {
    const obj = await s3.send(new GetObjectCommand({ Bucket: env.bucket, Key: key }));
    return JSON.parse(await obj.Body!.transformToString()) as T;
  } catch (err) {
    if (err instanceof NoSuchKey || (err as { name?: string }).name === "NoSuchKey") return null;
    throw err;
  }
}

export async function writeJson(key: string, value: unknown) {
  await s3.send(
    new PutObjectCommand({
      Bucket: env.bucket,
      Key: key,
      Body: JSON.stringify(value),
      ContentType: "application/json",
    }),
  );
}
