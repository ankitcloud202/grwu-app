import { test } from "node:test";
import assert from "node:assert/strict";
import { limitReached, periodStarts, SESSIONS_PER_DAY, SESSIONS_PER_MONTH } from "@/lib/limits";

test("a person under both limits may start a session", () => {
  assert.equal(limitReached(0, 0), null);
  assert.equal(limitReached(SESSIONS_PER_DAY - 1, SESSIONS_PER_MONTH - 1), null);
});

test("the daily limit stops the next session", () => {
  const hit = limitReached(SESSIONS_PER_DAY, SESSIONS_PER_DAY);
  assert.equal(hit?.code, "DAILY_LIMIT");
  assert.match(hit?.message ?? "", /5 rehearsals a day/);
});

test("the monthly limit stops the next session, also on a quiet day", () => {
  const hit = limitReached(0, SESSIONS_PER_MONTH);
  assert.equal(hit?.code, "MONTHLY_LIMIT");
  assert.match(hit?.message ?? "", /80 rehearsals a month/);
});

test("when both limits are reached, the person hears about the daily one first", () => {
  assert.equal(limitReached(SESSIONS_PER_DAY, SESSIONS_PER_MONTH)?.code, "DAILY_LIMIT");
});

test("the day and the month start at midnight UTC", () => {
  const { day, month } = periodStarts(new Date("2026-12-20T17:45:12.000Z"));
  assert.equal(day.toISOString(), "2026-12-20T00:00:00.000Z");
  assert.equal(month.toISOString(), "2026-12-01T00:00:00.000Z");
});

test("the periods use UTC, not the server's own time zone", () => {
  // 23:30 on 31 January in New York is already 1 February in UTC.
  const { day, month } = periodStarts(new Date("2027-01-31T23:30:00-05:00"));
  assert.equal(day.toISOString(), "2027-02-01T00:00:00.000Z");
  assert.equal(month.toISOString(), "2027-02-01T00:00:00.000Z");
});
