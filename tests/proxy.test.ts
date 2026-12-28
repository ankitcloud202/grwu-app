import { test, before } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

/* Route protection (src/proxy.ts): who gets in, who is sent to sign in, and where they land after. */

// The cookie the local Amplify Gen 3 backend sets. The proxy only checks that one is present;
// every API route checks the session itself (tests/repo-rules.test.ts).
const SESSION = "amplifygen3.session_token=test.value";

let proxy: (request: NextRequest) => Response;
before(async () => {
  process.env.AMPLIFY_BACKEND_URL = "http://localhost:3001";
  ({ proxy } = await import("@/proxy"));
});

const visit = (path: string, cookie?: string) =>
  proxy(new NextRequest(`http://localhost:3000${path}`, cookie ? { headers: { cookie } } : undefined));
const passes = (res: Response) => res.headers.get("x-middleware-next") === "1";
const goesTo = (res: Response) => {
  const to = new URL(res.headers.get("location") ?? "", "http://localhost:3000");
  return `${to.pathname}${to.search}`;
};

test("public pages open without a session", () => {
  for (const path of ["/", "/join", "/terms", "/privacy", "/reset-password"]) {
    assert.ok(passes(visit(path)), path);
  }
});

test("the sign-in and sign-up pages open without a session", () => {
  for (const path of ["/sign-in", "/sign-up", "/forgot-password"]) assert.ok(passes(visit(path)), path);
});

test("a signed-out visitor to an app page is sent to sign in, and comes back to the same page", () => {
  const res = visit("/rehearsals/new?type=CUSTOMER_CALL");
  assert.equal(res.status, 307);
  assert.equal(goesTo(res), `/sign-in?next=${encodeURIComponent("/rehearsals/new?type=CUSTOMER_CALL")}`);
});

test("every app area is protected", () => {
  for (const path of ["/dashboard", "/team", "/admin", "/rehearsals/abc", "/rehearsals/abc/live", "/sessions/abc"]) {
    assert.equal(visit(path).status, 307, path);
  }
});

test("a signed-out API call gets a 401 in the app's error shape, not a redirect", async () => {
  const res = visit("/api/team");
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: { code: "SIGNED_OUT", message: "Sign in again to continue." } });
});

test("an ended session can reach the sign-in page, with the old cookie still there", () => {
  assert.ok(passes(visit("/sign-in?ended=1&next=/dashboard", SESSION)));
});

test("two API routes are public: the invite lookup and the activation request", () => {
  assert.ok(passes(visit("/api/account/activation")));
  assert.equal(visit("/api/admin/users/u1").status, 401);
  assert.ok(passes(visit("/api/invites/info")));
  assert.equal(visit("/api/invites/accept").status, 401);
});

test("a signed-in person reaches the app", () => {
  for (const path of ["/dashboard", "/team", "/api/team"]) assert.ok(passes(visit(path, SESSION)), path);
});

test("a signed-in person who opens sign-in goes to the dashboard", () => {
  const res = visit("/sign-in", SESSION);
  assert.equal(res.status, 307);
  assert.equal(goesTo(res), "/dashboard");
});

test("the email verification link can finish sign-up while signed in", () => {
  assert.ok(passes(visit("/sign-up?verified=1", SESSION)));
});

test("with no backend address the app fails closed: everyone is treated as signed out", async () => {
  const saved = process.env.AMPLIFY_BACKEND_URL;
  delete process.env.AMPLIFY_BACKEND_URL;
  try {
    assert.equal(visit("/dashboard", SESSION).status, 307);
  } finally {
    process.env.AMPLIFY_BACKEND_URL = saved;
  }
});
