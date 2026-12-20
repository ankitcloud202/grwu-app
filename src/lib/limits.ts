/*
  Pilot limits for each person. They also cap what one account can spend on Bedrock.
  Plain functions with no imports, so the rules are easy to test (tests/limits.test.ts).
*/
export const SESSIONS_PER_DAY = 5;
export const SESSIONS_PER_MONTH = 80;

/** The start of the UTC day and of the UTC calendar month that `now` is in. */
export function periodStarts(now: Date): { day: Date; month: Date } {
  return {
    day: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())),
    month: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
  };
}

export type LimitHit = { code: "DAILY_LIMIT" | "MONTHLY_LIMIT"; message: string };

/** The limit this person has reached, or null when they may start another session. */
export function limitReached(startedToday: number, startedThisMonth: number): LimitHit | null {
  if (startedToday >= SESSIONS_PER_DAY) {
    return { code: "DAILY_LIMIT", message: `You can run ${SESSIONS_PER_DAY} rehearsals a day during the pilot. Come back tomorrow.` };
  }
  if (startedThisMonth >= SESSIONS_PER_MONTH) {
    return {
      code: "MONTHLY_LIMIT",
      message: `You can run ${SESSIONS_PER_MONTH} rehearsals a month during the pilot. The count starts again next month.`,
    };
  }
  return null;
}
