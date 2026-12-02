/** The Physical Score of a person, now and at their previous test session. */
import type { Db } from "../../core/db.ts";
import { dbTimestamp, nowUtc } from "../../core/values.ts";
import { PyDateTime } from "../../core/validation.ts";
import { latestIntensityCeiling } from "../onboarding/service.ts";
import type { User } from "../users/repo.ts";
import * as rules from "./rules.ts";

const DAY_US = 86_400n * 1_000_000n;

/**
 * The newest completed result of each test (at or before `before`, when given). The score only ever
 * looks at those, so the database picks them instead of sending the whole history.
 */
async function scoredResults(
  db: Db, userId: string, before: bigint | null = null, preferRated = false,
): Promise<rules.ScoredResult[]> {
  const cutoff = before === null ? null : PyDateTime.fromEpochMicros(before, 0).toJSON();
  // preferRated: the newest result a norm rated, else the newest one. A newer unrated retest (such as a
  // step test without the seated beat count) does not erase the last rating.
  const rows = await db.sql`SELECT DISTINCT ON (test_code) test_code, performed_at, status, indicators FROM test_results
    WHERE user_id = ${userId} AND status = 'completed'
      AND (${cutoff}::timestamptz IS NULL OR performed_at <= ${cutoff}::timestamptz)
    ORDER BY test_code,
      (${preferRated}::boolean AND EXISTS (SELECT 1 FROM jsonb_array_elements(indicators) i
        WHERE jsonb_typeof(i -> 'interpretation') = 'object')) DESC,
      performed_at DESC, created_at DESC`;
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
  const [results, newestRows] = await Promise.all([scoredResults(db, user.id, null, true), scoredResults(db, user.id)]);
  const current = rules.physicalScore(results, ceiling);
  // The previous score: everything measured before the day of the newest battery result.
  let previous = null;
  // When each test was last done (any result, rated or not): last tested, due.
  const latest = rules.latestByTest(newestRows);
  let newest: bigint | null = null;
  for (const b of current.battery) {
    const r = latest.get(b.test_code);
    if (r && (newest === null || r.performed_at > newest)) newest = r.performed_at;
  }
  if (newest !== null) {
    const dayStart = (newest / DAY_US) * DAY_US;
    const cutoff = dayStart - 1n;
    const earlier = await scoredResults(db, user.id, cutoff, true);
    const before = rules.physicalScore(earlier, ceiling, cutoff);
    if (before.score !== null) {
      // `as_of` is when that previous score was last measured (its newest battery result), not the
      // cutoff: "+8 since 14 Nov", the day the person actually tested, not "since yesterday 23:59 UTC".
      const prevLatest = rules.latestByTest(earlier, cutoff);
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
