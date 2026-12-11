import "server-only";
import { SignatureV4 } from "@smithy/signature-v4";
import { HttpRequest } from "@smithy/protocol-http";
import { Sha256 } from "@aws-crypto/sha256-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { env } from "./env";

export const URL_TTL_SECONDS = 300;

/**
 * SigV4-presigned WebSocket URL for the voice agent on AgentCore Runtime. The browser connects
 * to it directly, so audio never passes through the app's servers. The runtime session id is
 * the GRWU session id. IAM: bedrock-agentcore:InvokeAgentRuntimeWithWebSocketStream.
 */
export async function presignedAgentUrl(sessionId: string) {
  const runtimeArn = env.agentRuntimeArn;
  const region = runtimeArn.split(":")[3] || env.aiRegion;
  const signer = new SignatureV4({
    service: "bedrock-agentcore",
    region,
    credentials: fromNodeProviderChain(),
    sha256: Sha256,
  });
  const hostname = `bedrock-agentcore.${region}.amazonaws.com`;
  const request = new HttpRequest({
    method: "GET",
    protocol: "https:",
    hostname,
    path: `/runtimes/${encodeURIComponent(runtimeArn)}/ws`,
    query: {
      qualifier: "DEFAULT",
      "X-Amzn-Bedrock-AgentCore-Runtime-Session-Id": sessionId,
    },
    headers: { host: hostname },
  });
  const signed = await signer.presign(request, { expiresIn: URL_TTL_SECONDS });
  const qs = new URLSearchParams(signed.query as Record<string, string>).toString();
  return `wss://${hostname}${signed.path}?${qs}`;
}
