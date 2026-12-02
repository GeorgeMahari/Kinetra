/** The Physical Score (score-1) on real engine output. */
import { assert, assertEquals } from "@std/assert";
import { type Context, run, TESTS } from "../modules/assessments/engine/catalog.ts";
import { AREAS, battery, levelToScore, physicalScore, type ScoredResult } from "../modules/score/rules.ts";

const DAY = 86_400n * 1_000_000n;

const INPUTS: Record<string, unknown> = {
  body_measurements: { weight_kg: 70, waist_cm: 80 },
  resting_hr: { bpm: 65, method: "manual_pulse" },
  hrr_step: { recovery_mode: "passive_seated", hr_end: 150, hr_60: 110, hr_120: null, beats_first_minute: 100 },
  pushups: { variant: "toes", reps: 20 },
  chair_stand_30s: { reps: 15, used_arms: false },
  single_leg_stance: { left_s: 30, right_s: 25 },
  sit_reach: { reach_cm: 28 },
};

const ADULT: Context = { age: 30, sex_for_norms: "male", height_cm: 175, weight_kg: 70 };

function result(code: string, day: bigint, ctx: Context = ADULT, inputs = INPUTS[code]): ScoredResult {
  const out = run(TESTS[code], inputs, ctx);
  if (!out) throw new Error(`invalid inputs for ${code}`);
  return { test_code: code, performed_at: day * DAY, status: "completed", indicators: out[1] };
}

const all = (day: bigint, ctx: Context = ADULT) => Object.keys(INPUTS).map((c) => result(c, day, ctx));

Deno.test("weights add up to 100 and every dimension but lifestyle is in one area", () => {
  assertEquals(AREAS.reduce((x, a) => x + a.weight, 0), 100);
  const dims = AREAS.flatMap((a) => a.dimensions).sort();
  assertEquals(dims, ["balance", "body", "cardio", "mobility", "muscularEndurance", "recovery", "strength"]);
});

Deno.test("a level maps to 0-100 linearly and is clamped", () => {
  assertEquals(levelToScore(0.2), 0);
  assertEquals(levelToScore(0.6), 50);
  assertEquals(levelToScore(1.0), 100);
  assertEquals(levelToScore(1.2), 100);
});

Deno.test("the battery follows the safety ceiling", () => {
  const codes = (c: Parameters<typeof battery>[0]) => battery(c).map((b) => b.test_code);
  assertEquals(codes("submaximal"), [
    "body_measurements", "resting_hr", "hrr_step", "pushups", "chair_stand_30s", "single_leg_stance", "sit_reach",
  ]);
  assertEquals(codes("maximal"), codes("submaximal"));
  // A "consult" screening: no effort tests at all.
  assertEquals(codes("non_exertional"), ["body_measurements", "resting_hr", "single_leg_stance", "sit_reach"]);
  assertEquals(codes(null), codes("non_exertional"));
});

Deno.test("no score until the battery is complete", () => {
  const s = physicalScore(all(1n).filter((r) => r.test_code !== "sit_reach"), "submaximal");
  assertEquals(s.complete, false);
  assertEquals(s.score, null);
  assertEquals(s.battery.find((b) => b.test_code === "sit_reach")!.done, false);
  // Areas are still reported, so the app can show what is known so far.
  assertEquals(s.areas.find((a) => a.area === "cardio")!.status, "rated");
  assertEquals(s.areas.find((a) => a.area === "mobility")!.status, "not_measured");
});

Deno.test("a complete adult battery gives a weighted mean of rated areas", () => {
  const s = physicalScore(all(1n), "submaximal");
  assert(s.complete);
  assertEquals(s.rated_weight, 100);
  const expected = Math.round(s.areas.reduce((x, a) => x + a.weight * a.score!, 0) / 100);
  assertEquals(s.score, expected);
  assert(s.score! >= 0 && s.score! <= 100);
  for (const a of s.areas) assertEquals(a.status, "rated");
});

Deno.test("better results give a higher score", () => {
  const weak = physicalScore(all(1n), "submaximal").score!;
  const strongInputs: Record<string, unknown> = { ...INPUTS, pushups: { variant: "toes", reps: 45 }, chair_stand_30s: { reps: 25, used_arms: false } };
  const strong = physicalScore(
    Object.keys(INPUTS).map((c) => result(c, 1n, ADULT, strongInputs[c])),
    "submaximal",
  ).score!;
  assert(strong > weak, `${strong} > ${weak}`);
});

Deno.test("without sex for norms almost nothing is rated, so there is no score", () => {
  const s = physicalScore(all(1n, { ...ADULT, sex_for_norms: "not_specified" }), "submaximal");
  assert(s.complete);
  assert(s.rated_weight < 50, String(s.rated_weight));
  assertEquals(s.score, null);
});

Deno.test("a 16-year-old is rated where norms cover the age, and the score uses only those areas", () => {
  const teen: Context = { age: 16, sex_for_norms: "male", height_cm: 175, weight_kg: 70 };
  const s = physicalScore(all(1n, teen), "submaximal");
  assert(s.complete);
  assertEquals(s.areas.find((a) => a.area === "body")!.status, "not_rated");
  assertEquals(s.areas.find((a) => a.area === "cardio")!.status, "rated");
  assert(s.rated_weight >= 50);
  const rated = s.areas.filter((a) => a.score !== null);
  assertEquals(s.score, Math.round(rated.reduce((x, a) => x + a.weight * a.score!, 0) / s.rated_weight));
});

Deno.test("only the latest completed result of each test counts, up to the as-of time", () => {
  const first = all(1n);
  const better = result("pushups", 40n, ADULT, { variant: "toes", reps: 45 });
  const failed = { ...result("pushups", 50n, ADULT, { variant: "toes", reps: 0 }), status: "stopped_early" };
  const now = physicalScore([...first, better, failed], "submaximal");
  const before = physicalScore([...first, better, failed], "submaximal", 39n * DAY);
  assert(now.score! > before.score!);
  assertEquals(before.score, physicalScore(first, "submaximal").score);
  assertEquals(now.oldest_battery_result_at, 1n * DAY);
});
