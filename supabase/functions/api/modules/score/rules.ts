/**
 * The Physical Score (score-1): one number from 0 to 100 for the company's web page and the app,
 * built only from published norms (docs/SCIENCE.md, "Physical Score").
 *
 * - Each test result already carries its interpretation against an age- and sex-specific norm.
 *   insights/rules.ts turns those into a level per dimension (0.2–1.0); here a level becomes a score
 *   of 0–100 (the percentile it stands for).
 * - Dimensions are grouped into five areas with fixed weights, strongest evidence for health first.
 * - The score is the weighted mean of the areas that a norm could rate. It exists only once the
 *   first-run battery is complete and the rated areas weigh at least MIN_RATED_WEIGHT.
 *
 * Pure: no database, no clock. Versioned like every other rule set.
 */
import type { Dimension, IntensityCeiling } from "../../shared/vocab.ts";
import { allowed, TESTS } from "../assessments/engine/catalog.ts";
import { standing, type StandingBasis } from "../insights/rules.ts";

export const SCORE_VERSION = "score-1";
/** A retest is suggested this many days after the oldest result of the battery. */
export const RETEST_AFTER_DAYS = 28;
/** Below this total weight of rated areas there is no score (too little is known). */
export const MIN_RATED_WEIGHT = 50;

export type Area = "cardio" | "strength" | "body" | "balance" | "mobility";

export interface AreaDef {
  area: Area;
  weight: number;
  dimensions: Dimension[];
}

/**
 * Weights follow the strength of the evidence linking each capacity to health outcomes:
 * cardiorespiratory fitness (Kodama 2009), muscular strength (Leong 2015, PURE), body composition
 * (waist-to-height, NICE NG246), balance (Araujo 2022, 10-second one-leg stance) and flexibility
 * (weakest evidence). They add up to 100.
 */
export const AREAS: AreaDef[] = [
  { area: "cardio", weight: 30, dimensions: ["cardio", "recovery"] },
  { area: "strength", weight: 25, dimensions: ["strength", "muscularEndurance"] },
  { area: "body", weight: 20, dimensions: ["body"] },
  { area: "balance", weight: 15, dimensions: ["balance"] },
  { area: "mobility", weight: 10, dimensions: ["mobility"] },
];

export interface BatteryItem {
  test_code: string;
  area: Area;
}

/**
 * The first-run battery: short tests, all doable at home, at least one per area. The resting heart
 * rate (one minute, seated) is there for everyone: its norm covers teenagers too, and it rates the
 * heart when the step test is not allowed. The step test is added when the screening allows
 * submaximal effort; strength tests are left out otherwise, rather than replaced by something unsafe.
 */
export function battery(ceiling: IntensityCeiling | null): BatteryItem[] {
  const items: BatteryItem[] = [
    { test_code: "body_measurements", area: "body" },
    { test_code: "resting_hr", area: "cardio" },
    { test_code: "hrr_step", area: "cardio" },
    { test_code: "pushups", area: "strength" },
    { test_code: "chair_stand_30s", area: "strength" },
    { test_code: "single_leg_stance", area: "balance" },
    { test_code: "sit_reach", area: "mobility" },
  ];
  return items.filter((i) => allowed(TESTS[i.test_code], ceiling));
}

export interface ScoredIndicator {
  code: string;
  interpretation?: { reference_id: string; label: string; detail?: Record<string, unknown> | null } | null;
}

export interface ScoredResult {
  test_code: string;
  /** Microseconds since the epoch. */
  performed_at: bigint;
  status: string;
  indicators: ScoredIndicator[];
}

export type AreaStatus = "rated" | "not_rated" | "not_measured";

export interface AreaScore {
  area: Area;
  weight: number;
  status: AreaStatus;
  score: number | null;
  dimensions: { dimension: Dimension; score: number | null }[];
}

export interface PhysicalScore {
  version: string;
  score: number | null;
  complete: boolean;
  rated_weight: number;
  areas: AreaScore[];
  battery: (BatteryItem & { done: boolean })[];
  /** Microseconds since the epoch of the battery's oldest latest result, or null. */
  oldest_battery_result_at: bigint | null;
}

/** A dimension level (0.2–1.0, from insights) as a score of 0–100. */
export function levelToScore(level: number): number {
  return Math.round(Math.max(0, Math.min(100, ((level - 0.2) / 0.8) * 100)));
}

/** The latest completed result of each test performed at or before `asOf` (all of them when null). */
export function latestByTest(results: ScoredResult[], asOf: bigint | null = null): Map<string, ScoredResult> {
  const out = new Map<string, ScoredResult>();
  for (const r of results) {
    if (r.status !== "completed" || !(r.test_code in TESTS)) continue;
    if (asOf !== null && r.performed_at > asOf) continue;
    const prev = out.get(r.test_code);
    if (!prev || r.performed_at > prev.performed_at) out.set(r.test_code, r);
  }
  return out;
}

function dimensionScore(latest: Map<string, ScoredResult>, dimension: Dimension): { measured: boolean; score: number | null } {
  const judged: StandingBasis[] = [];
  let measured = false;
  for (const [code, r] of latest) {
    if (TESTS[code].dimension !== dimension) continue;
    measured = true;
    for (const i of r.indicators) {
      const it = i.interpretation;
      if (!it) continue;
      const p = it.detail?.percentile;
      judged.push({
        indicator: i.code, reference_id: it.reference_id, label: it.label,
        percentile: typeof p === "number" ? p : null,
      });
    }
  }
  const s = standing(judged, null, null);
  return { measured, score: s ? levelToScore(s.level) : null };
}

export function physicalScore(
  results: ScoredResult[], ceiling: IntensityCeiling | null, asOf: bigint | null = null,
): PhysicalScore {
  const latest = latestByTest(results, asOf);
  const areas: AreaScore[] = AREAS.map((a) => {
    const dims = a.dimensions.map((d) => ({ dimension: d, ...dimensionScore(latest, d) }));
    const rated = dims.filter((d) => d.score !== null).map((d) => d.score as number);
    const measured = dims.some((d) => d.measured);
    const score = rated.length ? Math.round(rated.reduce((x, y) => x + y, 0) / rated.length) : null;
    return {
      area: a.area,
      weight: a.weight,
      status: score !== null ? "rated" : measured ? "not_rated" : "not_measured",
      score,
      dimensions: dims.map((d) => ({ dimension: d.dimension, score: d.score })),
    };
  });
  const items = battery(ceiling).map((b) => ({ ...b, done: latest.has(b.test_code) }));
  const complete = items.every((b) => b.done);
  const ratedAreas = areas.filter((a) => a.score !== null);
  const ratedWeight = ratedAreas.reduce((x, a) => x + a.weight, 0);
  const score = complete && ratedWeight >= MIN_RATED_WEIGHT
    ? Math.round(ratedAreas.reduce((x, a) => x + a.weight * (a.score as number), 0) / ratedWeight)
    : null;
  let oldest: bigint | null = null;
  for (const b of items) {
    const r = latest.get(b.test_code);
    if (r && (oldest === null || r.performed_at < oldest)) oldest = r.performed_at;
  }
  return {
    version: SCORE_VERSION, score, complete, rated_weight: ratedWeight, areas, battery: items,
    oldest_battery_result_at: complete ? oldest : null,
  };
}
