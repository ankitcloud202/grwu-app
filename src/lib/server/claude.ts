import "server-only";
import { AnthropicBedrockMantle } from "@anthropic-ai/bedrock-sdk";

/**
 * Claude in Amazon Bedrock (bedrock-mantle endpoint). IAM: bedrock-mantle:CreateInference on the
 * Amplify environment role (infra/amplify-role.sh).
 * Sonnet 5.5 is gated per account on Bedrock. Until the account has access, calls fall back to
 * Sonnet 5 (same price tier); once access is granted Sonnet 5.5 is used with no code change.
 */
export const CLAUDE_MODELS = ["anthropic.claude-sonnet-5-5", "anthropic.claude-sonnet-5"];
let firstWorking = 0;

const client = new AnthropicBedrockMantle({ awsRegion: process.env.GRWU_AI_REGION ?? "us-east-1" });

export class ClaudeRefusalError extends Error {
  constructor(category?: string | null) {
    super(`Claude declined the request${category ? ` (${category})` : ""}`);
    this.name = "ClaudeRefusalError";
  }
}

/** One Claude call that must return JSON matching `schema` (structured outputs). */
type JsonOpts = {
  system: string;
  user: string;
  schema: Record<string, unknown>;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
};

export async function claudeJson<T>(opts: JsonOpts): Promise<T> {
  for (let i = firstWorking; i < CLAUDE_MODELS.length; i++) {
    try {
      const result = await claudeJsonWith<T>(CLAUDE_MODELS[i], opts);
      firstWorking = i;
      return result;
    } catch (err) {
      const notAvailable = (err as { status?: number })?.status === 404;
      if (!notAvailable || i === CLAUDE_MODELS.length - 1) throw err;
      console.warn(`${CLAUDE_MODELS[i]} not available in this account, trying ${CLAUDE_MODELS[i + 1]}`);
    }
  }
  throw new Error("No Claude model available");
}

async function claudeJsonWith<T>(model: string, opts: JsonOpts): Promise<T> {
  const response = await client.messages.create({
    model,
    max_tokens: opts.maxTokens ?? 16000,
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
    output_config: {
      effort: opts.effort ?? "medium",
      format: { type: "json_schema", schema: opts.schema },
    },
  });

  if (response.stop_reason === "refusal") {
    throw new ClaudeRefusalError(response.stop_details?.category ?? null);
  }
  // Cut off at max_tokens: the JSON is incomplete. Say so, instead of a parse error later.
  if (response.stop_reason === "max_tokens") {
    throw new Error(`Claude's answer was cut off at ${opts.maxTokens ?? 16000} tokens`);
  }
  const text = response.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") throw new Error("Claude returned no text");
  try {
    return JSON.parse(text.text) as T;
  } catch {
    throw new Error("Claude returned text that is not valid JSON");
  }
}
