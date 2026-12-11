#!/usr/bin/env bash
# Creates (or updates) the least-privilege IAM role for one Amplify Gen 3 environment of GRWU.
#
# Why a role of our own: the app's server code calls services with no first-party Amplify
# integration (Claude on the bedrock-mantle endpoint, and AgentCore to sign the voice
# WebSocket URL). That needs the environment in `full` role-permissions mode, and in full mode
# the app gets every permission of its role. With this role that is only what GRWU needs.
#
# Usage:
#   infra/amplify-role.sh <app-name> <env> <bucket-name> <agent-runtime-arn>
#   infra/amplify-role.sh grwu-app preview  grwuagent-files... arn:aws:bedrock-agentcore:us-east-1:123:runtime/grwu_voice-abc
#
# Uses your current AWS credentials (AWS_PROFILE) and AWS_REGION (default us-east-1).
# Prints the role ARN for `aws amplifygen3 env edit --role-arn`.
set -euo pipefail

APP="${1:?app name}"
ENV_NAME="${2:?environment (preview or production)}"
BUCKET="${3:?bucket name (GrwuAgent stack output BucketName)}"
RUNTIME_ARN="${4:?agent runtime ARN (GrwuAgent stack output AgentRuntimeArn)}"
REGION="${AWS_REGION:-us-east-1}"
ACCOUNT="$(aws sts get-caller-identity --query Account --output text)"
ROLE="${APP}-${ENV_NAME}-amplify"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

cat > "$WORK/trust.json" <<EOF
{"Version": "2012-10-17", "Statement": [{
  "Effect": "Allow",
  "Principal": {"Service": "amplifygen3.amazonaws.com"},
  "Action": "sts:AssumeRole",
  "Condition": {"StringEquals": {
    "aws:SourceAccount": "${ACCOUNT}",
    "aws:SourceArn": "arn:aws:amplifygen3:${REGION}:${ACCOUNT}:app/${APP}/environment/${ENV_NAME}"
  }}
}]}
EOF

cat > "$WORK/perms.json" <<EOF
{"Version": "2012-10-17", "Statement": [
  {"Sid": "PushLogs", "Effect": "Allow",
   "Action": ["logs:CreateLogStream", "logs:PutLogEvents"],
   "Resource": [
     "arn:aws:logs:${REGION}:${ACCOUNT}:log-group:/aws/amplifygen3/${APP}/build:log-stream:*",
     "arn:aws:logs:${REGION}:${ACCOUNT}:log-group:/aws/amplifygen3/${APP}/${ENV_NAME}/runtime-logs.local:log-stream:*"]},
  {"Sid": "CreateLogGroups", "Effect": "Allow",
   "Action": "logs:CreateLogGroup",
   "Resource": [
     "arn:aws:logs:${REGION}:${ACCOUNT}:log-group:/aws/amplifygen3/${APP}/build:*",
     "arn:aws:logs:${REGION}:${ACCOUNT}:log-group:/aws/amplifygen3/${APP}/${ENV_NAME}/runtime-logs.local:*"]},
  {"Sid": "CacheInvalidation", "Effect": "Allow",
   "Action": ["amplifygen3:StartCacheRevalidation", "amplifygen3:ResetCache"],
   "Resource": "arn:aws:amplifygen3:${REGION}:${ACCOUNT}:app/${APP}/environment/${ENV_NAME}/deployment/*"},
  {"Sid": "BackendConnect", "Effect": "Allow", "Action": "amplifygen3:Connect",
   "Resource": "arn:aws:amplifygen3:${REGION}:${ACCOUNT}:app/${APP}/environment/${ENV_NAME}/branch/*",
   "Condition": {"StringEquals": {"aws:ResourceAccount": "${ACCOUNT}"}}},
  {"Sid": "BackendDatabaseToken", "Effect": "Allow", "Action": "signin:CreateOAuth2Token",
   "Resource": "arn:aws:signin:${REGION}:${ACCOUNT}:service-principal/amplifygen3.amazonaws.com"},
  {"Sid": "Files", "Effect": "Allow",
   "Action": ["s3:GetObject", "s3:PutObject"],
   "Resource": ["arn:aws:s3:::${BUCKET}/decks/*", "arn:aws:s3:::${BUCKET}/briefs/*", "arn:aws:s3:::${BUCKET}/transcripts/*"]},
  {"Sid": "FilesList", "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::${BUCKET}"},
  {"Sid": "Claude", "Effect": "Allow", "Action": "bedrock-mantle:CreateInference", "Resource": "*"},
  {"Sid": "VoiceAgentUrl", "Effect": "Allow",
   "Action": ["bedrock-agentcore:InvokeAgentRuntimeWithWebSocketStream"],
   "Resource": ["${RUNTIME_ARN}", "${RUNTIME_ARN}/runtime-endpoint/*"]}
]}
EOF

if aws iam get-role --role-name "$ROLE" >/dev/null 2>&1; then
  aws iam update-assume-role-policy --role-name "$ROLE" --policy-document "file://$WORK/trust.json"
else
  aws iam create-role --role-name "$ROLE" --assume-role-policy-document "file://$WORK/trust.json" \
    --description "GRWU Amplify Gen 3 ${ENV_NAME} environment" >/dev/null
fi
aws iam put-role-policy --role-name "$ROLE" --policy-name grwu --policy-document "file://$WORK/perms.json"

aws iam get-role --role-name "$ROLE" --query Role.Arn --output text
