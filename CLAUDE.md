@AGENTS.md

# GRWU

GRWU ("Get Ready With Us", said "grew") is a voice AI rehearsal product for teams. People rehearse presentations, customer calls and client dry runs with a live AI audience, then get a readiness score.

- Stack: Next.js 16 (App Router, `src/`) on **AWS Amplify Gen 3** (`amplify.jsonc`, `aws amplifygen3`). Voice agent on Amazon Bedrock AgentCore. One Region: us-east-1.
- MVP architecture (as built): `docs/architecture/grwu-mvp-architecture.html`. Full architecture (later phases): `docs/architecture/grwu-architecture.html`. Both describe Amplify Gen 3; keep them in step with the code.
- Deploy guide: `docs/DEPLOY.md`. Do not run `deploy -e production`, delete anything, or change IAM without the user's go-ahead.

## Amplify Gen 3

- Local: `aws amplifygen3 local run` (Docker) starts Postgres, sign-in and the Data API, applies `migrations/`, then `next dev` on :3000. It sets `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`; `next.config.ts` inlines both for browser code.
- Schema: new files in `migrations/` only (`aws amplifygen3 local migration create --description "..."`). Never edit an applied migration. Every table: grants, `enable row level security`, policies with `(select auth.uid())`.
- Access model: `rehearsals`, `sessions`, `feedback` are read by the browser through the Data API (RLS: own rows; only `feedback.shared_with_owner` is writable). `teams`, `memberships`, `invites` have no browser grants: only server routes change them. Shared rehearsals (`rehearsals.shared_with_team`) are listed by server routes only; a teammate practises on their own copy (`source_id`), so runs and scores stay private.
- Auth: Gen 3 email + password (`backend.auth` in `amplify.jsonc`), email verification on (a link; locally it arrives in Mailpit at http://localhost:8025). Browser client `src/lib/backend.ts` uses `sessionStore: 'cookie'` so server code reads the user with `createServerAuth` (`src/lib/server/auth.ts`). A new user's personal team is made on first use (`ensureMembership`), not by a trigger.
- Route protection: `src/proxy.ts` (cookie presence only). Every API route calls `requireUser()`. Add new public routes to `PUBLIC_PATHS`.

## App structure

- Errors: `src/app/error.tsx`, `global-error.tsx` and `not-found.tsx` use `src/components/app/StatusPage.tsx`. Expected problems are an `ApiError` with a code and a message for the person; show it next to the action that failed.
- Tests: `npm test` runs `tests/*.test.ts` on Node's own test runner (no framework; `tests/hooks.mjs` resolves `@/` and `.ts`). Keep rules worth testing in plain modules with no server imports (`src/lib/limits.ts`, `intake-form.ts`, `coach.ts`, `panel.ts`). Node only strips types: no parameter properties, enums or namespaces in tested files.
- API routes: `src/app/api/**/route.ts`, wrapped in `handle()` (`src/lib/server/http.ts`): JSON out, `ApiError` becomes `{ error: { code, message } }`. Browser calls them with `api()` from `src/lib/data.ts`.
- Server code (`src/lib/server/`, `import "server-only"`): `db.ts` (service_role Data API client, bypasses RLS: check the caller first), `team.ts`, `shared.ts` (share a rehearsal with the team, list, copy to practise), `rehearsals.ts` (deck upload URL, create, intake, make plan), `sessions.ts` (start session, finish and score), `s3.ts`, `agent.ts` (SigV4-presigned AgentCore WebSocket URL), `claude.ts`.
- New rehearsal (`RehearsalComposer.tsx`): the user describes the meeting in a chat-style box. After the first message the box docks at the bottom (type there to answer in your own words or change the brief; the attach button is always in it). `POST /api/rehearsals/intake` has Claude either return the brief (`status: "ready"`) or ask up to 3 questions per round (at most 2 rounds) as JSON limited to single choice, multiple choice and short text (the json-render idea). It saves nothing: the page saves the brief with `POST /api/rehearsals`. `IntakeQuestions.tsx` shows the questions one at a time, with a row to type your own answer and Skip. Keep that catalogue small and validated (`cleanQuestions`). With no file attached, the page asks once for slides or notes (under the questions, or with the brief card).
- Attachments: PDF and PPTX slides, or DOCX, TXT and MD notes, up to 20 MB (`deck-text.ts` reads them all; the key stays `decks/...`).
- Live rehearsal (`LiveRehearsal.tsx`): a video-call room (Meet or Teams style). Lobby with your preview tile, then tiles for the audience, the coach and you, captions, and mic, camera, captions and end controls. The camera is optional and never leaves the browser. The coach is the parrot mascot; its name is `COACH_NAME` in `src/lib/coach.ts`. During the call it shows no numbers or tips (they distract): pace, fillers and the rest go into the feedback. Two or three people get 16:9 tiles sized to fill the space (`fitTiles`); captions sit in their own band under the tiles, one at a time, at most three rolling lines.
- A request is cut off at 60 seconds, but the work goes on. Plan and feedback routes save their result; the browser polls `plan_status` / session status.
- Claude: `@anthropic-ai/bedrock-sdk` `AnthropicBedrockMantle`, model `anthropic.claude-sonnet-5-5` (falls back to `anthropic.claude-sonnet-5`), IAM `bedrock-mantle:CreateInference`, structured output with `output_config.format`.
- Panel: a plan can add up to two more people (`panel`), each with their own Nova Sonic voice (`src/lib/panel.ts`, ids p1 to p3). A voice is fixed per Nova connection, so the agent runs one connection for whoever speaks and moves the floor itself: when the user names someone, when the speaker turns to someone by name, or after two questions from one person. The models never move it themselves (asked to call a tool for it, they read the call out loud). Test the agent locally with a fake brief and synthetic speech before deploying it.
- Voice agent: `ai-backend/` (Python, `uv`), Strands `BidiAgent` + Amazon Nova 2.5 Sonic on AgentCore Runtime. CDK in `infra/agent` (bucket + runtime). It reads `briefs/{sessionId}.json` and writes `transcripts/{sessionId}.json` in S3; it never touches Postgres. WebSocket protocol: top of `ai-backend/main.py`. Browser audio: `src/lib/audio.ts`.
- Storage keys: `decks/{userId}/*` (presigned PUT from the browser), `briefs/*` (app → agent), `transcripts/*` (agent → app).
- IAM: environments run in `full` role-permissions mode with the least-privilege role from `infra/amplify-role.sh`.
- Signed-in pages use `src/components/app/AppShell.tsx` and `app.module.css`.

## Landing page

- `src/app/page.tsx` + `src/components/landing/`. One story: the evening before the meeting. `Descent` pins the hero and flies the camera into the laptop in the photo; the product (`Film`) is already on that screen, grows to full size and plays four scenes; `Toughness`, `Privacy`, `Pricing` and `Questions` follow; `Surface` comes back out into the same room at sunrise. The only faces are the three small generated portraits in the film's room scene (`public/landing/people/`).
- Motion: GSAP + ScrollTrigger from `src/components/motion/gsap.ts`, Lenis smooth scrolling from `SmoothScroll.tsx` (`scrollToTarget` for scripted scrolls). The pinned section uses `position: sticky`, not ScrollTrigger `pin`. The dive follows the scroll, but one gesture is enough: `Descent` then scrolls the page itself to the first scene (`fly`), and back up the same way. The film does not follow the scroll: `Descent` moves the playhead of `filmTimeline(root, tl)` in real time from one `FILM_SCENES` rest to the next when the visitor reaches a scene. With reduced motion, or in a window under 500px high, nothing pins: the scenes stack in their final state.
- `RoomLights` covers the hero photo while it loads (a dim, blurred preview inside the page) and then turns the room on: sky, table, laptop. If `room-night.webp` changes, make its `PREVIEW` again and check `LAPTOP` in `Descent.tsx`.
- `LandingNav` shows a clock that runs with the scroll. It starts at the visitor's own day and time and ends at 10:00 on their next day (`storyTime.ts`, which also names that day in the film and in `Surface`). A section sets its place in the story with `data-at` (only the distances count) and picks the bar's look with `data-tone` (`photo`, `night`, `day`).
- The audience's questions are recordings (Amazon Polly) in `public/landing/voice/`; `voices.ts` holds each clip's loudness curve and word times, so waveforms need no Web Audio. Play them with `useVoice`. What the page shows must match the product: at most three audience members, three difficulty levels, one share switch (score only), no stored audio.
- Shared look: `theme.module.css` (margins, type steps, buttons). Photos in `public/landing/` were made with Stability image models on Amazon Bedrock.

## Branding

The brand lives in `branding/`. Read `branding/BRAND.md` before any UI work.

- `branding/tokens.css` is the only place brand values are defined. It is imported once in `src/app/layout.tsx`. Use the `--grwu-*` variables. Never hard-code a brand hex value in components or CSS.
- For tints and transparency, derive from tokens: `color-mix(in srgb, var(--grwu-white) 80%, transparent)`.
- Fonts: Geist (UI and display) and Geist Mono (scores, times, durations, eyebrow labels), loaded with `next/font/google` in the root layout. Use `var(--grwu-font-sans)` and `var(--grwu-font-mono)`.
- Color proportion: about 60% Ink or White, 30% Sky Blue, 10% Hot Pink. Hot Pink is an accent only (live dots, one emphasized word, "needs work" states).
- Contrast: body text is White on Ink, or Ink on White or Mist. Sky Blue and Hot Pink are for large text, icons and fills only.
- Shapes: pill buttons and nav, 18px card radius (`--grwu-radius-md`), 10px inner panels (`--grwu-radius-sm`).
- Glass surfaces are liquid glass: put `<LiquidGlass />` (`src/components/brand/LiquidGlass.tsx`) as the first child, and give the parent `position: relative; z-index: 0;` and a border-radius. Do not hand-roll `backdrop-filter` glass. Chromium gets edge refraction; Safari and Firefox fall back to blur automatically. Never put `isolation`, `filter`, `opacity < 1` or `mix-blend-mode` on an ancestor of a glass surface: it breaks the backdrop.
- Headlines: Geist 300 with one word in 500 for emphasis. The landing page alone uses Newsreader 300 (`--grwu-font-display`) for headlines and large figures, with no emphasised word.
- Voice: a calm coach, never a judge. Short sentences. Name real moments ("board review", "renewal call").
- The logo mark is the parrot mascot in `src/components/brand/Logo.tsx` (`LogoMark`, animated: the beak talks, the body hops; pass `animated={false}` for a still mark). Reuse it; do not redraw it. `src/app/icon.svg` is the same drawing with token values inlined; change both together. Master image: `branding/mascot/grwu-parrot.png`.
- `branding/hero.html` is the first hero design, kept for reference. The landing page no longer follows it.

## Icons

Use Phosphor Icons only: `@phosphor-icons/react` (https://phosphoricons.com). Do not add another icon library or hand-draw SVG icons.

- In Server Components import from `@phosphor-icons/react/ssr`. In Client Components (`"use client"`) import from `@phosphor-icons/react`.
- Default weight is `regular`. Use `fill` for small solid glyphs inside buttons (for example `Play`). Use `bold` only when an icon sits next to bold text.
- Sizes: 16 in buttons and inline UI, 20 in nav and list rows, 24+ for empty states.
- Icons inherit `currentColor`. Set color through CSS tokens, not the `color` prop with a hex value.
- Decorative icons get `aria-hidden="true"`. Icon-only buttons need an `aria-label`.

## Styling

- CSS Modules per component (`*.module.css`) plus `src/app/globals.css` for base styles. No Tailwind.
- Mobile first: every page must work at 375px wide with no horizontal scroll.
- Respect `prefers-reduced-motion`.

## Docs

Architecture and design documents in `docs/` are written in ASD-STE100 Simplified Technical English.
