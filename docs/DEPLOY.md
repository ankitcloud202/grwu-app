# Deploy GRWU

This guide deploys GRWU to one AWS account in `us-east-1`. Amazon Nova 2.5 Sonic and Amazon Bedrock AgentCore are available in that Region.

The deploy has two parts:

1. **The voice agent and its bucket** (`infra/agent`, AWS CDK). AgentCore Runtime runs the voice agent. One S3 bucket holds decks, session briefs and transcripts.
2. **The web app** (AWS Amplify Gen 3). It includes hosting, Postgres, sign-in and the Next.js server routes.

## Before you start

- AWS CLI v2.43 or later (`aws amplifygen3 help` must work)
- Node.js 22.12 or later, Docker (for the local stack), and [uv](https://docs.astral.sh/uv/) (it builds the agent zip)
- Credentials for the target account: `export AWS_PROFILE=<profile> AWS_REGION=us-east-1`
- Model access in Amazon Bedrock for Amazon Nova 2.5 Sonic and Claude Sonnet. Call each model once in the Bedrock console playground before the app calls it.

## 1. Deploy the voice agent and the bucket

```bash
cd infra/agent
npm ci
npx cdk bootstrap            # once per account and Region
npx cdk deploy -c appOrigins='["http://localhost:3000"]'
```

Write down the two stack outputs: `BucketName` and `AgentRuntimeArn`.

## 2. Make the IAM role for each environment

The app's server code calls Claude (the `bedrock-mantle` endpoint) and signs the AgentCore WebSocket URL. Amplify has no first-party integration for these two services, so each environment runs in `full` role-permissions mode with a role of our own. The role grants only what GRWU needs. Read `infra/amplify-role.sh` to see each permission.

```bash
infra/amplify-role.sh grwu-app preview    <BucketName> <AgentRuntimeArn>
infra/amplify-role.sh grwu-app production <BucketName> <AgentRuntimeArn>
```

Each command prints one role ARN.

## 3. Create the Amplify app

```bash
aws amplifygen3 create --name grwu-app --role-permissions-mode full
aws amplifygen3 env edit --env preview    --role-arn <preview role ARN>
aws amplifygen3 env edit --env production --role-arn <production role ARN>
```

`create` also makes two roles with `PowerUserAccess`. They are not used after the `env edit` commands. Delete them when you are sure they are not used (see "Clean up").

## 4. Connect the bucket and the agent

```bash
aws amplifygen3 integration connect s3 --name grwu_files --id <BucketName> --app grwu-app --env preview --env production
aws amplifygen3 var set AGENT_RUNTIME_ARN <AgentRuntimeArn> --app grwu-app -e preview -e production
```

To use the admin page (`/admin`), set who may open it. The account must exist and its email must be verified. If you do not set this variable, nobody can open the page. An admin can also deactivate and activate accounts there.

```bash
aws amplifygen3 var set ADMIN_EMAILS <your email> --app grwu-app -e production
```

The S3 integration gives the app `BUCKET_NAME` and `BUCKET_REGION`. Amplify sets `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` itself.

## 5. Deploy to preview

```bash
npm ci && npm run build            # optional local check
aws amplifygen3 deploy             # preview: makes the backend, applies migrations/, builds and deploys
```

The command prints the preview URL. Then:

1. Let the browser upload decks from that URL:
   ```bash
   cd infra/agent && npx cdk deploy -c appOrigins='["<preview URL>","http://localhost:3000"]'
   ```
2. Do a full check on the preview URL. Sign up, make a rehearsal with a deck, run a short live rehearsal, and read the feedback.

## 6. Deploy to production

Do this step only after the check on preview passes.

```bash
aws amplifygen3 deploy -e production
```

Add the production URL to `appOrigins` and deploy the CDK stack again.

To deploy on each push to GitHub, connect the repository:

```bash
aws amplifygen3 app edit --git . --git-branch main
```

## Costs and limits

- Each user can start 5 live rehearsals a day and 80 a month (`src/lib/server/sessions.ts`). One live call can be 30 minutes long at most, and it ends after 2 minutes with no speech (`infra/agent/lib/agent-stack.ts`).
- Every URL is public. Anyone can sign up, and Bedrock usage is billed to the account. Email verification is on (`requireEmailVerification` in `amplify.jsonc`), and each person has a daily and a monthly limit. Add access control if you want a private URL.
- The deployed backend sends at most 100 auth emails a day per account and Region (sign-up verification and password reset). Past that, no email goes out until the next UTC day.

## Run it locally

```bash
npm install
aws amplifygen3 local run          # Docker: Postgres, sign-in and the Data API, then `next dev` on :3000
```

Sign-up, teams and invites work with no AWS resources. Plans, live rehearsals and feedback need the bucket, the agent and Bedrock access. Put these in `.env.local` (the file is git-ignored):

```bash
BUCKET_NAME=<BucketName>
AGENT_RUNTIME_ARN=<AgentRuntimeArn>
```

## Clean up

- `aws amplifygen3 app delete --app grwu-app --yes` deletes the app, its environments and the backend data.
- `cd infra/agent && npx cdk destroy` deletes the agent. The bucket is kept (`RETAIN`). Empty it and delete it yourself if you do not need its files.
- Delete the unused `PowerUserAccess` roles that `create` made. `aws amplifygen3 env get -e <env> --output json` shows the role each environment uses.
