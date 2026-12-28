import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { countSessions, isAdminEmail, isListed } from "@/lib/admin";

const LIST = "owner@example.com, second@example.com";
const user = (email: string, emailVerified = true) => ({ email, emailVerified });

test("a listed, verified address is an admin, whatever its letter case", () => {
  assert.equal(isAdminEmail(user("owner@example.com"), LIST), true);
  assert.equal(isAdminEmail(user("Second@Example.com"), LIST), true);
});

test("a listed address that is not verified is not an admin", () => {
  assert.equal(isAdminEmail(user("owner@example.com", false), LIST), false);
  assert.equal(isAdminEmail({ email: "owner@example.com", emailVerified: "yes" as unknown as boolean }, LIST), false);
});

test("a similar address is not an admin", () => {
  for (const email of ["owner@example.co", "xowner@example.com", "owner@example.com.evil.example", "owner+1@example.com", LIST, ","]) {
    assert.equal(isAdminEmail(user(email), LIST), false, email);
  }
});

test("with no list, or an empty address, nobody is an admin", () => {
  for (const list of [undefined, "", " ", ",", ", ,"]) {
    assert.equal(isAdminEmail(user("owner@example.com"), list), false);
    assert.equal(isAdminEmail(user(""), list), false);
  }
});

test("an admin account is protected from being deactivated, verified or not", () => {
  assert.equal(isListed("Owner@example.com", LIST), true);
  assert.equal(isListed("someone@example.com", LIST), false);
});

test("an activation request comes first, and only counts while the account is deactivated", () => {
  const account = (id: string, active: boolean) => ({ id, name: id, email: `${id}@example.com`, emailVerified: true, joinedAt: null, active });
  const at = "2026-12-28T09:00:00Z";
  const rows = countSessions(
    [account("busy", true), account("asked", false)],
    [{ user_id: "busy", status: "DONE", started_at: at }],
    new Date(at),
    [{ user_id: "asked", requested_at: at }, { user_id: "busy", requested_at: at }],
  );
  assert.deepEqual(rows.map((r) => [r.id, r.requestedAt]), [["asked", at], ["busy", null]]);
});

test("both admin functions check the caller before anything else", () => {
  const code = readFileSync(join(import.meta.dirname, "../src/lib/server/admin.ts"), "utf8");
  const exported = [...code.matchAll(/export async function \w+\([^)]*\)[^{]*\{\s*([^\n]*)/g)].map((m) => m[1]);
  // The third is requestActivation, which is public and checks the password.
  assert.deepEqual(exported.slice(0, 2), ["requireAdmin(caller);", "requireAdmin(caller);"]);
  assert.equal(exported.length, 3);
});

test("sessions are counted for the right person, busiest first", () => {
  const account = (id: string, joinedAt: string) => ({ id, name: id, email: `${id}@example.com`, emailVerified: true, joinedAt, active: true });
  const rows = countSessions(
    [account("quiet", "2026-12-01T00:00:00Z"), account("busy", "2026-11-01T00:00:00Z"), account("new", "2026-12-20T00:00:00Z")],
    [
      { user_id: "busy", status: "DONE", started_at: "2026-10-01T09:00:00Z" },
      { user_id: "busy", status: "FAILED", started_at: "2026-12-27T09:00:00Z" },
      { user_id: "gone", status: "DONE", started_at: "2026-12-27T09:00:00Z" },
    ],
    new Date("2026-12-28T00:00:00Z"),
  );
  assert.deepEqual(rows.map((r) => r.id), ["busy", "new", "quiet"]);
  const { sessions, completed, sessions30d, lastSessionAt } = rows[0];
  assert.deepEqual({ sessions, completed, sessions30d, lastSessionAt }, { sessions: 2, completed: 1, sessions30d: 1, lastSessionAt: "2026-12-27T09:00:00Z" });
  assert.equal(rows[1].lastSessionAt, null);
});
