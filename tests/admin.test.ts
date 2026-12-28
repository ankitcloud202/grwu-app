import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { countSessions, isAdminEmail, isListed, viewUsers, type Sort } from "@/lib/admin";

const LIST = "owner@example.com, second@example.com";
/** The list as the page first shows it. */
const inOrder = (...args: Parameters<typeof countSessions>) =>
  viewUsers(countSessions(...args), { search: "", sort: "sessions", page: 1, size: 100 }).rows;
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
  const rows = inOrder(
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

test("sessions are counted for the right person", () => {
  const account = (id: string, joinedAt: string) => ({ id, name: id, email: `${id}@example.com`, emailVerified: true, joinedAt, active: true });
  const rows = inOrder(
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

const people = Array.from({ length: 45 }, (_, i) => ({
  id: `u${i}`,
  name: i === 7 ? "" : `Person ${String(i).padStart(2, "0")}`,
  email: `p${i}@example.com`,
  emailVerified: true,
  active: i !== 30,
  joinedAt: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(),
  sessions: i % 5,
  completed: 0,
  sessions30d: 0,
  lastSessionAt: i % 5 ? new Date(Date.UTC(2026, 11, 28, 0, i)).toISOString() : null,
  requestedAt: i === 30 ? "2026-12-28T00:00:00Z" : null,
}));
const view = (over: Partial<{ search: string; sort: Sort; page: number }>) => viewUsers(people, { search: "", sort: "sessions", page: 1, size: 20, ...over });

test("the pages cover everyone once", () => {
  const ids = [1, 2, 3].flatMap((page) => view({ page }).rows.map((u) => u.id));
  assert.equal(ids.length, 45);
  assert.equal(new Set(ids).size, 45);
  assert.deepEqual([view({ page: 3 }).from, view({ page: 3 }).pages, view({ page: 3 }).rows.length], [41, 3, 5]);
});

test("a page past the end gives the last page", () => {
  assert.equal(view({ page: 99 }).page, 3);
  assert.equal(view({ search: "person 12", page: 3 }).page, 1);
});

test("search looks in names and emails, in any letter case", () => {
  assert.deepEqual(view({ search: " PERSON 12 " }).rows.map((u) => u.id), ["u12"]);
  assert.deepEqual(view({ search: "p7@" }).rows.map((u) => u.id), ["u7"]);
  const none = view({ search: "nobody" });
  assert.deepEqual([none.found, none.from, none.pages, none.rows.length], [0, 0, 1, 0]);
});

test("each order is right, with an activation request always first", () => {
  const second = (sort: Sort) => {
    const { rows } = view({ sort });
    assert.equal(rows[0].id, "u30", sort);
    return rows[1].id;
  };
  assert.equal(second("sessions"), "u44");
  assert.equal(second("recent"), "u44");
  assert.equal(second("newest"), "u44");
  assert.equal(second("name"), "u7"); // no name: sorted by its email
});
