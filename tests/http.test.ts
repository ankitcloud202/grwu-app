import { test, mock } from "node:test";
import assert from "node:assert/strict";

// handle() waits for connection() so that Next.js never prerenders an API route. There is no
// request here, so the test gives it one that resolves at once.
mock.module("next/server", { namedExports: { connection: async () => undefined } });
const { ApiError, body, handle, sameSiteJson } = await import("@/lib/server/http");

test("a result is sent as JSON", async () => {
  const res = await handle(async () => ({ id: "r1" }))();
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { id: "r1" });
});

test("a route that returns nothing still answers ok", async () => {
  const res = await handle(async () => undefined)();
  assert.deepEqual(await res.json(), { ok: true });
});

test("an expected problem keeps its code, its message and its status", async () => {
  const res = await handle(async () => {
    throw new ApiError("DAILY_LIMIT", "You can run 5 rehearsals a day during the pilot.", 429);
  })();
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { error: { code: "DAILY_LIMIT", message: "You can run 5 rehearsals a day during the pilot." } });
});

test("an expected problem is a 400 unless the route says otherwise", async () => {
  const res = await handle(async () => {
    throw new ApiError("BAD_INPUT", "Add a title.");
  })();
  assert.equal(res.status, 400);
});

test("an unexpected error is logged and its details never reach the browser", async (t) => {
  const logged = t.mock.method(console, "error", () => undefined);
  const res = await handle(async () => {
    throw new Error("relation public.teams: permission denied for role amplify_admin at 10.0.0.7");
  })();
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.deepEqual(JSON.parse(text), { error: { code: "SERVER_ERROR", message: "Something went wrong on our side. Try again." } });
  assert.doesNotMatch(text, /permission denied|amplify_admin|10\.0\.0\.7/);
  assert.equal(logged.mock.callCount(), 1);
});

test("the route receives the arguments it was called with", async () => {
  const res = await handle(async (a: number, b: number) => ({ sum: a + b }))(2, 3);
  assert.deepEqual(await res.json(), { sum: 5 });
});

test("a body that is not JSON is read as empty, not as a crash", async () => {
  const bad = new Request("http://localhost/api/team", { method: "PATCH", body: "not json" });
  assert.deepEqual(await body(bad), {});
  const good = new Request("http://localhost/api/team", { method: "PATCH", body: JSON.stringify({ name: "Sales" }) });
  assert.deepEqual(await body(good), { name: "Sales" });
});

test("an admin change is refused when another website could have sent it", () => {
  const request = (headers: Record<string, string>) => new Request("https://app.example/api/admin/users/u1", { method: "PATCH", headers });
  const json = { "content-type": "application/json" };
  sameSiteJson(request({ ...json, "sec-fetch-site": "same-origin" }));
  for (const bad of [{ ...json, "sec-fetch-site": "cross-site" }, { ...json, "sec-fetch-site": "same-site" }, { "content-type": "text/plain" }]) {
    assert.throws(() => sameSiteJson(request(bad as Record<string, string>)), { code: "BAD_ORIGIN" });
  }
});
