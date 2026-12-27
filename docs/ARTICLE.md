# GRWU: rehearse the hard meeting before it happens

*Tag: #workplace-efficiency*

## The problem

Most of us rehearse an important meeting in our heads. We read the slides one more time, we nod at our own answers, and then we walk into the presentation, the board review or the renewal call. Ten minutes in, someone asks the question we had not said out loud, and the answer comes out longer and vaguer than we wanted.

The material is rarely the problem. The employee presenting a new idea knows it inside out. The account manager knows the account. The founder knows the numbers. What is missing is practice with someone who pushes back. Colleagues are busy, a dry run takes an hour of a senior person's time, and asking for one can feel like admitting you are not ready. So most people skip it.

GRWU ("Get Ready With Us", said "grew") is my answer. You describe the meeting in your own words and attach your deck if you have one. GRWU asks only what is missing, then builds a realistic audience: a persona with a name, a role, an opening line and five hard questions aimed at the weak spots. You join a room that looks like a video call and rehearse out loud, in real time, with up to three people. After the call you get a readiness score, the three fixes that matter most, and a better version of your weakest answer. Teams can invite colleagues with a link and share a rehearsal, so everyone practises for the same meeting. A member's scores stay private until that member chooses to share them.

## How it is built

The web app runs on **AWS Amplify Gen 3**: Next.js 16, sign-in, a managed Postgres database with row level security, and server routes, all from one `amplify.jsonc` file. Claude Sonnet in Amazon Bedrock writes the rehearsal plans and the feedback. The live voice conversation runs on **Amazon Bedrock AgentCore Runtime** with a Strands `BidiAgent` and **Amazon Nova 2.5 Sonic**. A small CDK app deploys the agent and an S3 bucket.

I built it with the **Amplify skill from the AWS Agent Toolkit** installed in Claude Code. The skill knew the Gen 3 CLI, the migration rules and the RLS patterns, so I spent my time on the product instead of on reading reference pages.

![The aws-amplify skill installed for Claude Code, shown by aws agent-toolkit list-installed-skills](amplify-skill.png)

## The aha moment

My first version of GRWU ran on Amplify Gen 2. To develop there, I ran a sandbox, and the sandbox deployed real resources to my AWS account. It cost money while I worked, and it used up service quotas on the account. Each change also meant a wait: in my experience, a deploy of a mid-size Gen 2 app took 7 to 8 minutes.

On Amplify Gen 3, the backend runs on my laptop. One command, `aws amplifygen3 local run`, starts Postgres, sign-in and the Data API in Docker. It needs no AWS account, costs nothing and touches no quota. I built and tested sign-up, teams, invites and every access rule this way before I deployed anything.

Then the deploys surprised me too. My production deploys of GRWU finish in under a minute: the last twelve took between 35 and 57 seconds each. An earlier one that applied a database migration took 50 seconds. A fix that used to cost a coffee break now costs less time than writing the commit message. That changed how I work: I ship small changes often, because trying an idea in production is no longer expensive.

The second aha was about audio. The server signs a short-lived WebSocket URL, and the browser streams audio straight to AgentCore. The voice never passes through the web servers, so the web tier stays small and the conversation stays fast.

## A tip for other builders

**Decide what your build type-checks.** My first production deploy on Amplify failed with "Cannot find module 'aws-cdk-lib'". The root `tsconfig.json` included the CDK app in `infra/`, whose packages are not installed in the web build. It worked on my laptop only because I had installed them locally. The fix was one line: exclude `infra/` and `ai-backend/` from the app's type check. If your repo holds more than one project, check this before the first deploy, and run the exact build command Amplify runs (`npx @aws-amplifygen3/adapter-nextjs`) with a clean install.

A second, smaller tip: write your access rules as row level security policies in the migration, next to the table, and test them on the local stack as two different users. I checked that a person's own rows come back and a teammate's rows come back empty before the first deploy.

## What I learned

- **Put security where it cannot be skipped.** A rule in the database protects every query, whichever code sends it. The routes that still need a role check, such as teams and invites, each check the caller first.
- **Keep the slow work off the request path.** Plans and feedback can take longer than a web request. The app saves a status, does the work, and the page polls until it is ready.
- **Least privilege per environment.** Each Amplify environment gets its own IAM role that can touch only its bucket paths, its AI model and its own agent runtime.
- **Share the brief, not the scores.** A team can practise for the same meeting: one person shares a rehearsal, and each colleague gets a private copy. The team sees how many people have practised, and nobody's score is exposed. People rehearse more when they know that nobody is watching the result.
- **Tone matters as much as accuracy.** Feedback that reads like a judge makes people stop rehearsing. GRWU's coach, Kiko the parrot, is written to sound calm and specific: it names the real moment and gives one fix at a time.

## What I would do differently

- **Start on Gen 3.** I built the first version on Gen 2 and then rebuilt it. Starting with a backend that runs on my laptop would have saved me the rebuild, the waiting and the sandbox costs.
- **Run the real production build on day one.** My first deploy failed on something that a clean install would have shown me in a minute. Next time I will run the exact Amplify build command before I write the first feature.

## Running cost

GRWU has almost no fixed cost. What it costs depends on how much people rehearse.

- **Hosting, sign-in and database (Amplify Gen 3):** $0 a month. GRWU runs on the free Basic plan.
- **One rehearsal** (the plan, a live voice call on AgentCore with Nova 2.5 Sonic, and the feedback): about $0.22 for a 10-minute call. The live voice is about 14 cents of that, and the plan and feedback are 7 to 8 cents. I worked this out from the AWS bill for real calls on two different days.
- **Storage (S3):** close to zero. Briefs are deleted after 7 days.

To keep costs predictable, each user can start 5 live rehearsals a day and 80 a month, a call ends after 30 minutes, and it closes after 2 minutes of silence. From 11 to 26 December 2026, all of GRWU's AI usage came to $0.87. These are list prices, before any AWS credits.

## Try it

- Live app: https://grwu-app.amplify.app
- Code: https://github.com/ankitcloud202/grwu-app
- Demo video: https://youtu.be/dV_K4PO0Vio

Next time you have a presentation, a board review or a renewal call coming up, say it out loud first. Get ready with us.
