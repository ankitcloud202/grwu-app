# GRWU · Get Ready With Us

**Category:** #workplace-efficiency · Built for the AWS "Amplify Your Ideas" hackathon with AWS Amplify Gen 3.

**Live app:** https://grwu-app.amplify.app

**Demo video (2:53):** https://youtu.be/dV_K4PO0Vio

[![CI](https://github.com/ankitcloud202/grwu-app/actions/workflows/ci.yml/badge.svg)](https://github.com/ankitcloud202/grwu-app/actions/workflows/ci.yml)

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
- `teams`, `memberships`, `invites`, `activation_requests`: no grants to browser roles. Only the server routes in `src/app/api` change them. Each route checks the caller's session and role first, or for an activation request the person's password.
- `/admin`: a list of accounts and their session counts, for the addresses in `ADMIN_EMAILS` only. The server checks the session, that the email is verified, and the list, before it reads anything. Everyone else gets the "not found" page. It shows counts and dates, never a rehearsal, a transcript or a score. An admin can deactivate an account: the person is signed out, every sign-in is refused, and their data is kept until the account is activated again. An admin account cannot be deactivated. A deactivated person sees a screen at sign-in where they can ask to be activated again; the request shows at the top of `/admin`.

## Repository

```
amplify.jsonc            Amplify Gen 3 app: build commands and sign-in settings
migrations/              Postgres schema, grants and row level security policies
src/
  app/                   Next.js pages, and the API routes in app/api
  app/error.tsx          Error page for anything a page did not handle (also not-found.tsx, global-error.tsx)
  components/            UI, one folder for each area: auth, dashboard, rehearsal, feedback, team, landing
  lib/server/            Server-only code: auth, database, S3, Claude, AgentCore URL signing
  lib/backend.ts         Browser client for the Amplify Gen 3 backend
  lib/data.ts            Browser helpers: api() for the app's routes, row types
  lib/limits.ts          Rehearsal limits for each person (plain functions, tested)
  proxy.ts               Route protection: signed-out visitors go to the sign-in page
ai-backend/              Voice agent (Python, uv) for AgentCore Runtime
infra/agent/             CDK app: the AgentCore runtime and the S3 bucket
infra/amplify-role.sh    Least-privilege IAM role for each Amplify environment
branding/                Brand tokens (tokens.css) and the brand guide
tests/                   Tests on Node's own test runner: `npm test`
docs/DEPLOY.md           Step-by-step deploy guide
docs/architecture/       Architecture documents (open the HTML files in a browser)
docs/ARTICLE.md          The story behind the project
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

You can run GRWU on your own machine with no AWS account. Sign-up, teams, invites and shared rehearsals all work. The three AI steps (plan, live rehearsal, feedback) need AWS: see [Run the AI steps](#run-the-ai-steps).

### What you need

| Tool | Version | Why |
|---|---|---|
| [Node.js](https://nodejs.org) | 22.12 or later | Runs the Next.js app |
| [Docker](https://www.docker.com/products/docker-desktop/) | Any recent version, started | Runs the local Postgres, sign-in and Data API |
| [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) | 2.43 or later | Gives the `aws amplifygen3` command. No AWS credentials are needed for the local stack. |

Check the CLI: `aws amplifygen3 help` must print help text. If it prints "invalid choice", update the AWS CLI.

### Steps

```bash
git clone https://github.com/ankitcloud202/grwu-app.git
cd grwu-app
npm install
aws amplifygen3 local run
```

The last command does these things, and stays in the foreground:

1. It pulls the local backend image and starts Postgres, sign-in and the Data API in Docker.
2. It applies the two files in `migrations/`.
3. It starts the app and prints its address: http://localhost:3000, or the next free port.

The first run prints three `no_api_grant` warnings for `teams`, `memberships` and `invites`. These are correct: only server code reads those tables.

### Sign up on your machine

1. Open the app address and select **Get started**.
2. Enter a name, any email address and a password of 8 characters or more.
3. Open the local mail catcher at http://localhost:8025 and select the link in the "Verify your email" message. No real email is sent.
4. Give your team a name. You are now on the dashboard.

To try the team features, open a private window, make an invite link on the **Team** page, and sign up a second person with it.

### Run the AI steps

Plans, live rehearsals and feedback call Amazon Bedrock and AgentCore, so they need the agent and the bucket from [docs/DEPLOY.md](docs/DEPLOY.md), step 1. Then:

1. Copy `.env.example` to `.env.local` and fill in the two values from the CDK stack outputs.
2. Set AWS credentials that can read the bucket, call Claude on Bedrock and sign the AgentCore URL: `export AWS_PROFILE=<profile> AWS_REGION=us-east-1`.
3. Run `aws amplifygen3 local run` again.

Without these, the app still runs. It shows "The voice agent is not deployed yet." when you start a live rehearsal.

### Stop and reset

- **Stop:** press Ctrl+C, then run `aws amplifygen3 local stop`. Your local data is kept.
- **Start from empty:** `aws amplifygen3 local destroy` deletes the local database.

### If something goes wrong

| What you see | What to do |
|---|---|
| `aws: error: argument command: Invalid choice` for `amplifygen3` | Update the AWS CLI to 2.43 or later. |
| "Cannot connect to the Docker daemon" | Start Docker Desktop, wait until it is running, then run the command again. |
| "Another next dev server is already running" | A dev server from an earlier run is still open. Stop it, then run `aws amplifygen3 local run` again. |
| The app opens on port 3002, not 3000 | Another program uses port 3000. Use the address that the command prints. |
| No verification email | It is in the local mail catcher, http://localhost:8025, not in your real inbox. |
| "Sign in again to continue." | Your session ended. Sign in again. |

## Environment variables

| Name | Set by | Needed for |
|---|---|---|
| `AMPLIFY_BACKEND_URL` | Amplify Gen 3, and `local run` | Everything. You never set it by hand. |
| `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Amplify Gen 3, and `local run` | Everything. Safe in browser code: row level security applies. |
| `BUCKET_NAME` | The Amplify S3 integration, or `.env.local` | Decks, session briefs, transcripts |
| `AGENT_RUNTIME_ARN` | `aws amplifygen3 var set`, or `.env.local` | Live rehearsals |
| `ADMIN_EMAILS` | Optional. `aws amplifygen3 var set`, or `.env.local` | Who may open `/admin`, with commas between addresses. Not set: nobody. |
| `GRWU_AI_REGION` | Optional. Default `us-east-1` | Where Claude, Nova Sonic and AgentCore run |

There are no secrets in this repository and none in the browser. Server code gets its AWS permissions from the IAM role of the Amplify environment.

## Error handling

- **API routes.** Every route in `src/app/api` runs inside `handle()` (`src/lib/server/http.ts`). An expected problem is an `ApiError` with a stable code, a message written for the person, and the right HTTP status, for example `DAILY_LIMIT` with 429. Anything else is logged on the server and the person gets one generic line, so no internal detail leaks.
- **Browser calls.** `api()` (`src/lib/data.ts`) turns a failed call into that message, and has its own lines for "no connection" and "this is taking longer than usual". Each screen shows the message next to the action that failed.
- **Slow AI work.** A plan or a score can take longer than one web request. The server saves a status (`PLANNING`, `ANALYZING`), and the page polls it. If the work fails, the status becomes `FAILED` and the page offers "Re-plan" or "Run again". A session that never finishes is closed after a time limit, so no page waits for ever.
- **Claude.** A refusal, an answer cut off at the token limit, and text that is not valid JSON each give a clear error (`src/lib/server/claude.ts`).
- **Live call.** The room handles a refused microphone, a dropped connection and an error from the agent, and says what to do next.
- **Everything else.** `src/app/error.tsx` catches what a page did not handle, `global-error.tsx` covers the root layout, and `not-found.tsx` is the 404 page.

## Deploy

See [docs/DEPLOY.md](docs/DEPLOY.md). It covers the voice agent (AWS CDK), the IAM role, the Amplify app, costs and clean-up.

## Checks

```bash
npm test             # 80 tests, about a second, no AWS and no Docker
npm run typecheck    # TypeScript (makes Next.js's route types first)
npm run lint         # ESLint
npm run build        # production build
```

### What the tests cover

The tests run on Node's own test runner (`tests/`), so they add no packages. They need Node.js 22.12 or later.

| File | What it proves |
|---|---|
| `repo-rules.test.ts` | Every table has row level security. Team tables have no browser grants. The browser can change one column only. Every API route uses `handle()` and checks the signed-in user. |
| `proxy.test.ts` | Signed-out visitors are sent to sign in and come back to the same page. API calls get a 401, not a redirect. With no backend address, the app treats everyone as signed out. |
| `http.test.ts` | An expected problem keeps its code, message and status. An unexpected error is logged, and its details never reach the browser. |
| `auth-errors.test.ts` | After sign-in, nobody is sent to another site (open redirect). Error messages are calm and leak nothing. |
| `admin.test.ts` | Only a listed, verified address is an admin. With no list, nobody is. Every admin function checks the caller first. Session counts belong to the right person. Search, order and pages show everyone once. |
| `limits.test.ts` | 5 rehearsals a day and 80 a month, counted by the UTC day and month. |
| `intake-form.test.ts` | The form Claude asks stays inside the limits the page is built for, whatever the model sends. |
| `deck-text.test.ts` | PowerPoint, Word, text and Markdown files are read correctly. A long file is shortened. A wrong or broken file is refused. |
| `coach.test.ts` | Pace, filler words and talk share are measured from the user's turns only, with no division by zero. |
| `panel.test.ts` | Each person in the room gets a different voice. |

The tests do not call AWS, so they do not cover Claude's answers, the live voice call or the database itself. Those flows were checked by hand against the local stack: API calls for each rule (who may read, share and practise), row level security through the Data API, and the screens at desktop and phone width.

Every push to `main` runs these four checks on GitHub Actions (`.github/workflows/ci.yml`).

## Licence

[MIT](LICENSE).
