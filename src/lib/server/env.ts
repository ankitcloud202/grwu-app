import "server-only";

/*
  Server-side settings.
  - AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY: set by Amplify Gen 3 (and by `local run`).
  - BUCKET_NAME: the S3 integration (decks, session briefs and transcripts).
  - AGENT_RUNTIME_ARN: the voice agent on AgentCore Runtime (`aws amplifygen3 var set`).
  - ADMIN_EMAILS: who may open /admin, with commas between addresses. Not set: nobody.
  - GRWU_AI_REGION: where Claude, Nova Sonic and AgentCore run (default us-east-1).
*/

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See docs/DEPLOY.md.`);
  return value;
}

export const env = {
  get backendUrl() {
    return required("AMPLIFY_BACKEND_URL");
  },
  get publishableKey() {
    return required("AMPLIFY_BACKEND_PUBLISHABLE_KEY");
  },
  get bucket() {
    return required("BUCKET_NAME");
  },
  get agentRuntimeArn() {
    return process.env.AGENT_RUNTIME_ARN ?? "";
  },
  get adminEmails() {
    return process.env.ADMIN_EMAILS;
  },
  get aiRegion() {
    return process.env.GRWU_AI_REGION ?? "us-east-1";
  },
};
