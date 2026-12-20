# GRWU · Get Ready With Us

**Category:** #workplace-efficiency · Built for the AWS "Amplify Your Ideas" hackathon with AWS Amplify Gen 3.

**Live app:** https://grwu-app.amplify.app

GRWU (said "grew") is a voice AI rehearsal app for teams. Before a board review, a renewal call or a client dry run, you rehearse it out loud with a live AI audience that pushes back. Then you get a readiness score and the three fixes that matter most.

## Who it is for

The account manager two days before a renewal call. The founder before a board meeting. The consultant before a client dry run. These people know their material, but they have not yet said it out loud to someone who asks the hard questions.

## How it works

1. **Brief.** Tell GRWU about the meeting in your own words. Claude asks, one question at a time, only what is missing: who is in the room, what they care about, and what you need from the meeting. Attach your slides (PDF or PPTX) or notes (DOCX, TXT or MD) if you have them.
2. **Plan.** Claude reads the brief and the deck. Then it writes a realistic persona, an opening line and five hard questions aimed at the weak spots.
3. **Rehearse.** Join a room that looks like a video call and speak with the persona in real time. A meeting with several people (a board, or a CFO and procurement) gets up to three people, each with their own voice; speak to anyone by name and they answer. Amazon Nova 2.5 Sonic runs the voice conversation on Amazon Bedrock AgentCore. When an answer is vague, the persona asks Claude for a sharper follow-up. Kiko, the GRWU parrot, sits in the call as your coach: it listens quietly, takes notes, and writes the feedback after.
4. **Feedback.** Claude scores the transcript against your own brief. You get message coverage, answers to the hard questions, pace and filler words, timing, three fixes, and a better version of your weakest answer.
5. **Team.** Invite colleagues with a link. Share a rehearsal with the team, so everyone practises for the same meeting: each colleague gets their own copy of the brief and the audience. The team sees how many people have practised it. Owners see who practises. A member's scores stay private until that member shares them.

## Architecture

| Part | Service |
|---|---|
| Web app, hosting, server routes | **AWS Amplify Gen 3** (Next.js 16 adapter) |
| Database | Amplify Gen 3 backend: managed Postgres with row level security (`migrations/`) |
| Sign-in | Amplify Gen 3 auth (email and password) |
| Data API | Amplify Gen 3 Data API. The browser reads only its own rows; RLS enforces this. |
| Files | Amazon S3 through an Amplify S3 integration. Decks go from the browser to S3 with presigned URLs. |
| Plans and feedback | Claude Sonnet in Amazon Bedrock |
| Live voice agent | Amazon Bedrock AgentCore Runtime + Strands `BidiAgent` + Amazon Nova 2.5 Sonic (`ai-backend/`) |

```
Browser ──HTTPS──> Amplify Gen 3 (Next.js) ──> Postgres (RLS) · S3 · Claude on Bedrock
   │                       │
   │                       └── signs a short-lived WebSocket URL
   └──WebSocket (audio)──> AgentCore Runtime (Nova 2.5 Sonic) ──> S3 transcript
```

The audio goes straight from the browser to AgentCore, so it never passes through the web servers. The agent reads its brief from S3 and writes the transcript back to S3. It has no access to the database.

### Access model

- `rehearsals`, `sessions`, `feedback`: a signed-in user reads only their own rows through the Data API. A user can change one column only: `feedback.shared_with_owner`.
- Shared rehearsals: a teammate never reads the shared row through the Data API. A server route lists the team's shared rehearsals after it checks the team. To practise, a teammate gets a copy that they own (`rehearsals.source_id`), so runs and scores on it are theirs only. The team sees a count of people who practised, never a score.
- `teams`, `memberships`, `invites`: no grants to browser roles. Only the server routes in `src/app/api` change them. Each route checks the caller's session and role first.

## Repository

```
amplify.jsonc          Amplify Gen 3 app: build, sign-in settings
migrations/            Postgres schema, grants and RLS policies
src/app/               Next.js pages and API routes (src/app/api)
src/lib/server/        Server-only code: auth, database, S3, Claude, AgentCore URL signing
src/lib/backend.ts     Browser client for the Amplify Gen 3 backend
ai-backend/            Voice agent (Python, uv) for AgentCore Runtime
infra/agent/           CDK app: AgentCore runtime and the S3 bucket
infra/amplify-role.sh  Least-privilege IAM role for each Amplify environment
branding/              Brand tokens and guide
docs/DEPLOY.md         Step-by-step deploy guide
```

## Built with the Amplify skill

GRWU was built with the `aws-amplify` skill from the AWS Agent Toolkit, installed for Claude Code:

```bash
aws agent-toolkit add-skill --skill-name aws-amplify --agent claude-code
aws agent-toolkit list-installed-skills
```

```json
{
    "skills": [
        {
            "agent": "Claude Code",
            "name": "aws-amplify",
            "path": "~/.claude/skills/aws-amplify/SKILL.md"
        }
    ]
}
```

![Terminal output of aws agent-toolkit list-installed-skills, showing the aws-amplify skill installed for Claude Code](docs/amplify-skill.png)

The skill guided the Amplify Gen 3 work in this repository: `amplify.jsonc`, the migrations with grants and row level security, the local stack, the IAM role for each environment, and the deploys.

## Limits

Each person can start 5 live rehearsals a day and 80 a month. A call ends after 30 minutes, or after 2 minutes with no speech. These limits keep the cost of the public URL predictable.

## Run it locally

You need Node.js 22.12 or later, Docker, and AWS CLI v2.43 or later.

```bash
npm install
aws amplifygen3 local run
```

This command starts a local Postgres, sign-in and the Data API in Docker. It applies `migrations/` and starts the app on http://localhost:3000. You can sign up, set up a team and send invites with no AWS resources. Plans, live rehearsals and feedback need the deployed agent and bucket (see [docs/DEPLOY.md](docs/DEPLOY.md)).

## Deploy

See [docs/DEPLOY.md](docs/DEPLOY.md).

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```
