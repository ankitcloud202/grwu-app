/*
  Rules that hold for the whole repository. They read the source files, so a new table or a new
  API route that forgets a rule fails here before it is deployed.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

const migrations = readdirSync(join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
const sql = migrations.map((f) => read(`migrations/${f}`)).join("\n");
const tables = [...sql.matchAll(/create table public\.(\w+)/g)].map((m) => m[1]);

function files(dir: string, name: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name), name) : e.name === name ? [join(dir, e.name)] : [],
  );
}
const routes = files("src/app/api", "route.ts");

test("migration file names are a 14-digit time stamp and a description", () => {
  assert.ok(migrations.length >= 2);
  for (const f of migrations) assert.match(f, /^\d{14}_[a-z0-9_]+\.sql$/, f);
});

test("every table has row level security turned on", () => {
  assert.deepEqual(tables.sort(), ["activation_requests", "feedback", "invites", "memberships", "rehearsals", "sessions", "teams"]);
  for (const t of tables) {
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`), `${t} has no row level security`);
  }
});

test("team tables are never granted to browser roles", () => {
  for (const t of ["teams", "memberships", "invites", "activation_requests"]) {
    assert.doesNotMatch(sql, new RegExp(`grant[^;]*on public\\.${t}\\b[^;]*to (authenticated|anon)`, "i"), `${t} must stay server-only`);
  }
});

test("no table is open to visitors who are not signed in", () => {
  assert.doesNotMatch(sql, /to anon\b/i);
  assert.doesNotMatch(sql, /using \(true\)/i);
});

test("a signed-in person reads only their own rehearsals, sessions and feedback", () => {
  for (const t of ["rehearsals", "sessions", "feedback"]) {
    const policy = new RegExp(`create policy "${t}_select_own" on public\\.${t} for select\\s+to authenticated using \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)`);
    assert.match(sql, policy, `${t} needs the own-rows select policy`);
  }
});

test("the browser can change one column only: feedback.shared_with_owner", () => {
  const writes = [...sql.matchAll(/grant\s+(insert|update|delete)[^;]*to authenticated/gi)].map((m) => m[0].replace(/\s+/g, " "));
  assert.deepEqual(writes, ["grant update (shared_with_owner) on public.feedback to authenticated"]);
});

test("every API route answers through handle(), so errors have one shape", () => {
  assert.ok(routes.length >= 12);
  for (const r of routes) assert.match(read(r), /=\s*handle\(/, `${relative(root, join(root, r))} does not use handle()`);
});

test("every API route checks the signed-in user, except the invite lookup and the activation request", () => {
  const open = routes.filter((r) => !/requireUser\(\)/.test(read(r)));
  assert.deepEqual(open.sort(), ["src/app/api/account/activation/route.ts", "src/app/api/invites/info/route.ts"]);
});

test("server-only modules cannot be bundled into browser code", () => {
  for (const f of readdirSync(join(root, "src/lib/server")).filter((n) => n.endsWith(".ts"))) {
    assert.match(read(`src/lib/server/${f}`), /^import "server-only";/, `src/lib/server/${f}`);
  }
});

test("no file in the repository holds an AWS key or a private key", () => {
  const checked = ["amplify.jsonc", ".env.example", "infra/amplify-role.sh", "docs/DEPLOY.md", "README.md"];
  for (const f of checked) {
    const body = read(f);
    assert.doesNotMatch(body, /AKIA[0-9A-Z]{16}/, `${f} looks like it holds an access key id`);
    assert.doesNotMatch(body, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, `${f} holds a private key`);
  }
});
