# GRWU: rehearse the hard meeting before it happens

*Tag: #workplace-efficiency*

## The problem

Most of us rehearse an important meeting in our heads. We read the slides one more time, we nod at our own answers, and then we walk into the board review or the renewal call. Ten minutes in, someone asks the question we had not said out loud, and the answer comes out longer and vaguer than we wanted.

The material is rarely the problem. The account manager knows the account. The founder knows the numbers. What is missing is practice with someone who pushes back. Colleagues are busy, a dry run takes an hour of a senior person's time, and asking for one can feel like admitting you are not ready. So most people skip it.

GRWU ("Get Ready With Us", said "grew") is my answer. You describe the meeting in your own words and attach your deck if you have one. Claude asks only what is missing, then builds a realistic audience: a persona with a name, a role, an opening line and five hard questions aimed at the weak spots. You join a room that looks like a video call and rehearse out loud, in real time, with up to three people. After the call you get a readiness score, the three fixes that matter most, and a better version of your weakest answer. Teams can invite colleagues with a link and share a rehearsal, so everyone practises for the same meeting. A member's scores stay private until that member chooses to share them.

## How it is built

The web app runs on **AWS Amplify Gen 3**: Next.js 16, sign-in, a managed Postgres database with row level security, and server routes, all from one `amplify.jsonc` file. Claude Sonnet in Amazon Bedrock writes the rehearsal plans and the feedback. The live voice conversation runs on **Amazon Bedrock AgentCore Runtime** with a Strands `BidiAgent` and **Amazon Nova 2.5 Sonic**. A small CDK app deploys the agent and an S3 bucket.

I built it with the **Amplify skill from the AWS Agent Toolkit** installed in Claude Code. The skill knew the Gen 3 CLI, the migration rules and the RLS patterns, so I spent my time on the product instead of on reading reference pages.

![The aws-amplify skill installed for Claude Code, shown by aws agent-toolkit list-installed-skills](amplify-skill.png)

## The aha moment

My first version kept access rules inside Lambda functions. Every read went through code I had to write, test and secure. When I moved to Amplify Gen 3, I put the rules in the database instead. Each table's migration grants access, turns on row level security and adds a policy: a signed-in user reads only rows where `user_id` is their own ID. The browser then reads its own rehearsals, sessions and feedback directly through the Data API, with no API code in between.

The surprise was how much code this removed. One policy line replaced a whole layer of handlers, and the rule now holds for every query, including the ones I have not written yet. Tables that only the server should change, such as teams and invites, simply get no browser grants at all. I tested both sides: my own rows return 200, and anything else returns 403.

The second aha was about audio. The server signs a short-lived WebSocket URL, and the browser streams audio straight to AgentCore. The voice never passes through the web servers, so the web tier stays small and the conversation stays fast.

## A tip for other builders

**Decide what your build type-checks.** My first production deploy on Amplify failed with "Cannot find module 'aws-cdk-lib'". The root `tsconfig.json` included the CDK app in `infra/`, whose packages are not installed in the web build. It worked on my laptop only because I had installed them locally. The fix was one line: exclude `infra/` and `ai-backend/` from the app's type check. If your repo holds more than one project, check this before the first deploy, and run the exact build command Amplify runs (`npx @aws-amplifygen3/adapter-nextjs`) with a clean install.

A second, smaller tip: run `aws amplifygen3 local run` early. It starts Postgres, sign-in and the Data API in Docker, so I could test sign-up, teams, invites and every RLS policy before I spent anything on AWS.

## What I learned

- **Put security where it cannot be skipped.** Rules in the database protect every query. Rules in handlers protect only the handlers you remember to write.
- **Keep the slow work off the request path.** Plans and feedback can take longer than a web request. The app saves a status, does the work, and the page polls until it is ready.
- **Least privilege per environment.** Each Amplify environment gets its own IAM role that can touch only its bucket paths, Claude and its own agent runtime.
- **Share the brief, not the scores.** A team can practise for the same meeting: one person shares a rehearsal, and each colleague gets a private copy. The team sees how many people have practised, and nobody's score is exposed. People rehearse more when they know that nobody is watching the result.
- **Tone matters as much as accuracy.** Feedback that reads like a judge makes people stop rehearsing. GRWU's coach, Kiko the parrot, is written to sound calm and specific: it names the real moment and gives one fix at a time.

## Running cost

<!-- TODO before publishing: replace the bracketed values with real figures from AWS Cost Explorer after the live deploy has run for a few days. Do not publish estimates. -->

GRWU has two kinds of cost: a small fixed base, and a cost per rehearsal.

- **Hosting, sign-in and database (Amplify Gen 3):** [fill in from the bill].
- **One rehearsal** (a plan from Claude, a live voice call on AgentCore with Nova 2.5 Sonic, and feedback from Claude): about [fill in] for a 10-minute call.
- **Storage (S3):** close to zero. Briefs are deleted after 7 days.

To keep costs predictable, each user can start 5 live rehearsals a day and 80 a month, a call ends after 30 minutes, and it closes after 2 minutes of silence. Over the judging period, the total came to [fill in].

## Try it

- Live app: https://grwu-app.amplify.app
- Code: https://github.com/ankitcloud202/grwu-app
- Demo video: [link]

Next time you have a board review or a renewal call coming up, say it out loud first. Get ready with us.
