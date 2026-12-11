import * as path from "node:path";
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import { CfnRuntime } from "aws-cdk-lib/aws-bedrockagentcore";
import { Effect, PolicyStatement, Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { BlockPublicAccess, Bucket, BucketEncryption, HttpMethods } from "aws-cdk-lib/aws-s3";
import { Asset } from "aws-cdk-lib/aws-s3-assets";
import type { Construct } from "constructs";

/*
  - One private bucket: decks/ (browser uploads with presigned PUTs), briefs/ (app -> agent),
    transcripts/ (agent -> app).
  - The voice agent on Amazon Bedrock AgentCore Runtime (direct code deployment). The zip is
    built from ai-backend/ by ai-backend/scripts/package.sh (uv, arm64 wheels).
  The Amplify app connects the bucket with an S3 integration and gets the runtime ARN as a
  variable (docs/DEPLOY.md).
*/

const AI_BACKEND = path.resolve(__dirname, "../../../ai-backend");
const ZIP = path.join(AI_BACKEND, "dist/agent.zip");

export class AgentStack extends Stack {
  constructor(scope: Construct, id: string, props: StackProps & { appOrigins: string[] }) {
    super(scope, id, props);

    const bucket = new Bucket(this, "Files", {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
      cors: props.appOrigins.length
        ? [{ allowedMethods: [HttpMethods.PUT], allowedOrigins: props.appOrigins, allowedHeaders: ["content-type"], maxAge: 3000 }]
        : undefined,
      lifecycleRules: [
        // Briefs are only needed to start a call.
        { prefix: "briefs/", expiration: Duration.days(7) },
      ],
    });

    if (process.env.GRWU_SKIP_AGENT_BUILD !== "1" || !existsSync(ZIP)) {
      execSync(path.join(AI_BACKEND, "scripts/package.sh"), { stdio: "inherit" });
    }
    const code = new Asset(this, "AgentCode", { path: ZIP });

    const role = new Role(this, "AgentRole", {
      assumedBy: new ServicePrincipal("bedrock-agentcore.amazonaws.com", {
        conditions: { StringEquals: { "aws:SourceAccount": this.account } },
      }),
      description: "GRWU voice agent execution role",
    });
    code.grantRead(role);
    bucket.grantRead(role, "briefs/*");
    bucket.grantRead(role, "transcripts/*");
    bucket.grantPut(role, "transcripts/*");

    role.addToPolicy(
      new PolicyStatement({
        actions: ["bedrock:InvokeModel", "bedrock:InvokeModelWithBidirectionalStream", "bedrock:InvokeModelWithResponseStream"],
        resources: [`arn:aws:bedrock:${this.region}::foundation-model/amazon.nova-2-5-sonic*`],
      }),
    );
    role.addToPolicy(new PolicyStatement({ actions: ["bedrock-mantle:CreateInference"], resources: ["*"] }));
    role.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["logs:CreateLogGroup", "logs:CreateLogStream", "logs:PutLogEvents", "logs:DescribeLogStreams", "logs:DescribeLogGroups"],
        resources: [`arn:aws:logs:${this.region}:${this.account}:log-group:/aws/bedrock-agentcore/runtimes/*`],
      }),
    );
    role.addToPolicy(
      new PolicyStatement({
        actions: ["xray:PutTraceSegments", "xray:PutTelemetryRecords", "cloudwatch:PutMetricData"],
        resources: ["*"],
      }),
    );

    const runtime = new CfnRuntime(this, "VoiceAgent", {
      agentRuntimeName: "grwu_voice",
      description: "GRWU live rehearsal persona (Nova 2.5 Sonic + Claude)",
      roleArn: role.roleArn,
      agentRuntimeArtifact: {
        codeConfiguration: {
          code: { s3: { bucket: code.s3BucketName, prefix: code.s3ObjectKey } },
          entryPoint: ["main.py"],
          runtime: "PYTHON_3_13",
        },
      },
      networkConfiguration: { networkMode: "PUBLIC" },
      protocolConfiguration: "HTTP",
      environmentVariables: {
        TRANSCRIPT_BUCKET: bucket.bucketName,
        SONIC_MODEL_ID: "amazon.nova-2-5-sonic",
        CLAUDE_MODEL_ID: "anthropic.claude-sonnet-5-5",
        MAX_SESSION_SEC: "1800",
        IDLE_SEC: "120",
      },
    });
    runtime.node.addDependency(role);

    new CfnOutput(this, "BucketName", { value: bucket.bucketName });
    new CfnOutput(this, "AgentRuntimeArn", { value: runtime.attrAgentRuntimeArn });
  }
}
