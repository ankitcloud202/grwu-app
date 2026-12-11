import { App } from "aws-cdk-lib";
import { AgentStack } from "../lib/agent-stack";

/*
  GRWU voice agent infrastructure. Region: us-east-1 (Nova 2.5 Sonic and AgentCore run there).
  appOrigins: the browser origins allowed to upload decks to the bucket (the Amplify URLs).
    npx cdk deploy -c appOrigins='["https://<your-app-url>","http://localhost:3000"]'
*/
const app = new App();
const origins = app.node.tryGetContext("appOrigins");

new AgentStack(app, "GrwuAgent", {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "us-east-1" },
  appOrigins: typeof origins === "string" ? JSON.parse(origins) : (origins ?? []),
  description: "GRWU voice rehearsal agent (AgentCore Runtime) and its S3 bucket",
});
