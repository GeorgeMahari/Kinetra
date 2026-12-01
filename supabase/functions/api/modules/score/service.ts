/** The Physical Score of a person, now and at their previous test session. */
import type { Db } from "../../core/db.ts";
import { dbTimestamp, nowUtc } from "../../core/values.ts";
import { PyDateTime } from "../../core/validation.ts";
import { latestIntensityCeiling } from "../onboarding/service.ts";
import type { User } from "../users/repo.ts";
import * as rules from "./rules.ts";

const DAY_US = 86_400n * 1_000_000n;

async function scoredResults(db: Db, userId: string): Promise<rules.ScoredResult[]> {
  const rows = await db.sql`SELECT test_code, performed_at, status, indicators FROM test_results
    WHERE user_id = ${userId}`;
  return rows.map((r) => ({
    test_code: r.test_code as string,
    performed_at: dbTimestamp(r.performed_at as string)!.epochMicros(),
    status: r.status as string,
    indicators: r.indicators as rules.ScoredIndicator[],
  }));
}

const at = (us: bigint | null) => (us === null ? null : PyDateTime.fromEpochMicros(us, 0));

export async function physicalScore(db: Db, user: User) {
  const ceiling = await latestIntensityCeiling(db, user);
  const results = await scoredResults(db, user.id);
  const current = rules.physicalScore(results, ceiling);
  // The previous score: everything measured before the day of the newest battery result.
  let previous = null;
  const latest = rules.latestByTest(results);
  let newest: bigint | null = null;
  for (const b of current.battery) {
    const r = latest.get(b.test_code);
    if (r && (newest === null || r.performed_at > newest)) newest = r.performed_at;
  }
  if (newest !== null) {
    const dayStart = (newest / DAY_US) * DAY_US;
    const cutoff = dayStart - 1n;
    const before = rules.physicalScore(results, ceiling, cutoff);
    if (before.score !== null) {
      // `as_of` is when that previous score was last measured (its newest battery result), not the
      // cutoff: "+8 since 14 Nov", the day the person actually tested, not "since yesterday 23:59 UTC".
      const prevLatest = rules.latestByTest(results, cutoff);
      let measured: bigint | null = null;
      for (const b of before.battery) {
        const r = prevLatest.get(b.test_code);
        if (r && (measured === null || r.performed_at > measured)) measured = r.performed_at;
      }
      previous = { score: before.score, as_of: at(measured ?? cutoff) };
    }
  }
  const oldest = current.oldest_battery_result_at;
  const now = nowUtc();
  const nowUs = now.epochMicros();
  return {
    version: current.version,
    score: current.score,
    complete: current.complete,
    rated_weight: current.rated_weight,
    min_rated_weight: rules.MIN_RATED_WEIGHT,
    intensity_ceiling: ceiling,
    areas: current.areas,
    // Per test: when it was last done, and whether it is due again (RETEST_AFTER_DAYS later).
    battery: current.battery.map((b) => {
      const r = latest.get(b.test_code);
      return {
        ...b,
        last_at: r ? at(r.performed_at) : null,
        due: r ? nowUs - r.performed_at >= BigInt(rules.RETEST_AFTER_DAYS) * DAY_US : false,
      };
    }),
    previous,
    change: previous && current.score !== null ? current.score - previous.score : null,
    last_tested_at: at(newest),
    retest_due_at: oldest === null ? null : at(oldest + BigInt(rules.RETEST_AFTER_DAYS) * DAY_US),
    computed_at: now,
  };
}
