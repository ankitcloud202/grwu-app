import { test } from "node:test";
import assert from "node:assert/strict";
import { authErrorMessage, safeNext } from "@/lib/auth-errors";

test("after sign-in, a path on this site is kept", () => {
  assert.equal(safeNext("/rehearsals/new"), "/rehearsals/new");
  assert.equal(safeNext("/team?tab=invites"), "/team?tab=invites");
});

test("after sign-in, nobody is sent to another site", () => {
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/\\/evil.example", "javascript:alert(1)", "evil.example", ""]) {
    assert.equal(safeNext(bad), "/dashboard", `must refuse ${JSON.stringify(bad)}`);
  }
  assert.equal(safeNext(null), "/dashboard");
});

test("a wrong password gives a calm message that does not say which part was wrong", () => {
  assert.equal(authErrorMessage({ code: "INVALID_EMAIL_OR_PASSWORD" }), "That email and password do not match.");
});

test("a deactivated person is told so", () => {
  assert.match(authErrorMessage({ code: "BANNED_USER", status: 403 }), /deactivated/);
});

test("rate limits are explained, by code or by status", () => {
  assert.match(authErrorMessage({ code: "over_request_rate_limit" }), /Wait a minute/);
  assert.match(authErrorMessage({ status: 429 }), /Wait a minute/);
});

test("no connection has its own message", () => {
  assert.match(authErrorMessage({ status: 0 }), /cannot reach the server/);
});

test("an unknown error never shows its internal text", () => {
  const message = authErrorMessage({ code: "PG_CONNECTION_REFUSED", message: "connect ECONNREFUSED 10.0.0.7:5432" });
  assert.equal(message, "Something went wrong. Try again.");
  assert.equal(authErrorMessage(null), "Something went wrong. Try again.");
});
