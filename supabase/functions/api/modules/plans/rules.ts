/**
 * Improvement plans (plan-3): health zones, a focus, and an 8-week schedule whose doses grow 5% a
 * week, with a rest day every week (ACSM 2009 progression; see docs/SCIENCE.md, section 8). No
 * points and no streak (D50). Pure and deterministic.
 *
 * Calendar days are PyDate values; set membership uses `dayKey` (ordinal and task code).
 */
import type { PyDate } from "../../core/validation.ts";
import { pyRound } from "../../shared/pymath.ts";
import type { IntensityCeiling } from "../../shared/vocab.ts";

export const PLAN_VERSION = "plan-3";
export const PLAN_WEEKS = 8;
/** Dose growth per completed week: within the 2–10 % ACSM advises, at its cautious end. */
export const WEEKLY_GAIN = 0.05;
export const ATTENTION_BELOW = 0.45;
export const STRENGTH_FROM = 0.85;

export const EVIDENCE_ORDER = [
  "cardio", "strength", "muscularEndurance", "body", "balance", "recovery", "mobility", "lifestyle",
] as const;

export const FAMILY: Record<string, string> = {
  cardio: "aerobic",
  recovery: "aerobic",
  body: "aerobic",
  strength: "muscle",
  muscularEndurance: "muscle",
  balance: "control",
  mobility: "control",
  lifestyle: "lifestyle",
};

const CEILING_ORDER: Record<IntensityCeiling, number> = { non_exertional: 0, submaximal: 1, maximal: 2 };

export type Levels = Record<string, number | null | undefined>;

export function zone(level: number | null | undefined): "attention" | "fine" | "strength" | "unknown" {
  if (level === null || level === undefined) return "unknown";
  if (level < ATTENTION_BELOW) return "attention";
  return level < STRENGTH_FROM ? "fine" : "strength";
}

const evidenceIndex = (d: string) => (EVIDENCE_ORDER as readonly string[]).indexOf(d);
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Python's ascending sort of (level, evidence index, dimension) tuples. */
function byLevel(a: [number, number, string], b: [number, number, string]): number {
  return a[0] - b[0] || a[1] - b[1] || cmpStr(a[2], b[2]);
}

/** The lowest-standing dimension of another family; unmeasured ones by evidence order after that. */
export function secondaryFor(primary: string, levels: Levels): string {
  const other = EVIDENCE_ORDER.filter((d) => FAMILY[d] !== FAMILY[primary]);
  const measured = other
    .filter((d) => levels[d] !== null && levels[d] !== undefined)
    .map((d) => [levels[d] as number, evidenceIndex(d), d] as [number, number, string])
    .sort(byLevel);
  return measured.length ? measured[0][2] : other[0];
}

/** (primary, secondary); see rules.py `choose_focus`. */
export function chooseFocus(levels: Levels, relevance?: Record<string, number> | null): [string, string] {
  const measured = Object.entries(levels)
    .filter(([d, lv]) => lv !== null && lv !== undefined && d in FAMILY)
    .map(([d, lv]) => [lv as number, evidenceIndex(d), d] as [number, number, string])
    .sort(byLevel);
  let primary = measured.length ? measured[0][2] : "cardio";
  if (relevance && Object.keys(relevance).length && measured.length && measured[0][0] >= ATTENTION_BELOW) {
    // max over (relevance, -level, -index, dimension)
    let best: [number, number, number, string] | null = null;
    for (const [lv, i, d] of measured) {
      if (!(lv < STRENGTH_FROM)) continue;
      const cand: [number, number, number, string] = [relevance[d] ?? 0.0, -lv, -i, d];
      if (
        best === null || cand[0] > best[0] ||
        (cand[0] === best[0] && (cand[1] > best[1] || (cand[1] === best[1] && (cand[2] > best[2] || (cand[2] === best[2] && cand[3] > best[3])))))
      ) best = cand;
    }
    if (best !== null && best[0] > 0) primary = best[3];
  }
  return [primary, secondaryFor(primary, levels)];
}

export interface TaskDef {
  code: string;
  dimension: string;
  unit: "min" | "reps" | "s" | "steps";
  base: [number, number, number]; // starting dose for zone attention / fine / strength
  cap: number;
  sets: number;
  ceiling: IntensityCeiling; // lowest safety ceiling that allows it
}

const T = (
  code: string, dimension: string, unit: TaskDef["unit"], base: [number, number, number], cap: number, sets: number,
  ceiling: IntensityCeiling,
): TaskDef => ({ code, dimension, unit, base, cap, sets, ceiling });

export const TASKS: Record<string, TaskDef> = Object.fromEntries([
  T("brisk_walk", "cardio", "min", [20, 25, 30], 60, 1, "non_exertional"),
  T("steady_cardio", "cardio", "min", [15, 20, 30], 60, 1, "submaximal"),
  T("intervals", "cardio", "reps", [4, 6, 8], 12, 1, "maximal"),
  T("sit_to_stand", "strength", "reps", [8, 10, 15], 25, 3, "submaximal"),
  T("plank", "strength", "s", [20, 30, 45], 120, 3, "submaximal"),
  T("pushups", "muscularEndurance", "reps", [4, 8, 12], 30, 3, "submaximal"),
  T("balance_hold", "balance", "s", [20, 30, 40], 60, 3, "non_exertional"),
  T("mobility_flow", "mobility", "min", [5, 8, 10], 20, 1, "non_exertional"),
  T("daily_steps", "body", "steps", [5000, 7000, 8000], 12000, 1, "non_exertional"),
  T("wind_down", "lifestyle", "min", [20, 30, 30], 30, 1, "non_exertional"),
].map((t) => [t.code, t]));

export const SESSION: Record<string, string[]> = {
  cardio: ["steady_cardio"],
  recovery: ["steady_cardio"],
  body: ["brisk_walk"],
  strength: ["sit_to_stand", "plank"],
  muscularEndurance: ["pushups", "plank"],
  balance: ["balance_hold"],
  mobility: ["mobility_flow"],
  lifestyle: ["brisk_walk"],
};

export const GENTLE: Record<string, string> = {
  steady_cardio: "brisk_walk",
  intervals: "brisk_walk",
  sit_to_stand: "balance_hold",
  plank: "mobility_flow",
  pushups: "mobility_flow",
};

export function allowed(code: string, ceiling: IntensityCeiling): boolean {
  return CEILING_ORDER[TASKS[code].ceiling] <= CEILING_ORDER[ceiling];
}

function fit(code: string, ceiling: IntensityCeiling): string {
  while (!allowed(code, ceiling)) code = GENTLE[code];
  return code;
}

/** Everything a plan's schedule is derived from; stored with the plan, so it never shifts. */
export interface PlanParams {
  primary: string;
  secondary: string;
  ceiling: IntensityCeiling;
  base: Record<string, number>; // starting dose per task code
}

export function makeParams(
  primary: string, secondary: string, levels: Levels, ceiling: IntensityCeiling | null, adult: boolean,
): PlanParams {
  let eff: IntensityCeiling = ceiling ?? "non_exertional";
  if (!adult) eff = "non_exertional";
  const zoneIndex = { attention: 0, unknown: 0, fine: 1, strength: 2 };
  const base = Object.fromEntries(Object.values(TASKS).map((t) => [t.code, t.base[zoneIndex[zone(levels[t.dimension])]]]));
  return { primary, secondary, ceiling: eff, base };
}

/**
 * The week: the focus on Monday, Wednesday and Friday, the second focus on Tuesday and Thursday (so a
 * muscle group always has 48 hours between sessions, ACSM 2009), an easy aerobic day on Saturday, and
 * Sunday off.
 */
function dayCodes(p: PlanParams, weekday: number): string[] {
  const primary = SESSION[p.primary], secondary = SESSION[p.secondary];
  const aerobic = FAMILY[p.primary] === "aerobic";
  const layout: Record<number, string[]> = {
    0: primary,
    1: secondary,
    2: primary,
    3: secondary,
    4: aerobic && p.primary !== "body" ? ["intervals"] : primary,
    5: aerobic ? ["brisk_walk"] : ["daily_steps"],
    6: [],
  };
  return [...new Set(layout[weekday].map((c) => fit(c, p.ceiling)))]; // no duplicates, order kept
}

/** True on the weekly rest day of a running plan. */
export function isRestDay(p: PlanParams, startedOn: PyDate, day: PyDate): boolean {
  const index = day.ordinal() - startedOn.ordinal();
  return 0 <= index && index < PLAN_WEEKS * 7 && dayCodes(p, day.weekday()).length === 0;
}

const STEP = { min: 1, reps: 1, s: 5, steps: 100 } as const;

/** The dose on day `dayIndex` of the plan: the same all week, 5 % more each new week, up to the cap. */
export function dose(p: PlanParams, code: string, dayIndex: number): number {
  const t = TASKS[code];
  const value = Math.min(t.cap, p.base[code] * (1 + WEEKLY_GAIN) ** Math.floor(dayIndex / 7));
  const step = STEP[t.unit];
  return pyRound(value / step) * step;
}

export interface DayTask {
  code: string;
  dimension: string;
  dose: number;
  unit: string;
  sets: number;
}

/** Tasks planned for a calendar day; empty outside the plan. */
export function dayTasks(p: PlanParams, startedOn: PyDate, day: PyDate): DayTask[] {
  const index = day.ordinal() - startedOn.ordinal();
  if (!(0 <= index && index < PLAN_WEEKS * 7)) return [];
  return dayCodes(p, day.weekday()).map((c) => ({
    code: c, dimension: TASKS[c].dimension, dose: dose(p, c, index), unit: TASKS[c].unit, sets: TASKS[c].sets,
  }));
}

export interface PlanSpan {
  params: PlanParams;
  started_on: PyDate;
  ended_on: PyDate | null; // an abandoned plan stops counting on this day
}

/** Completions are keys of (day ordinal, task code). */
export const dayKey = (day: PyDate, code: string) => `${day.ordinal()}|${code}`;

function tasksOn(spans: PlanSpan[], day: PyDate): DayTask[] {
  for (let i = spans.length - 1; i >= 0; i--) {
    const s = spans[i];
    if (s.started_on.compare(day) <= 0 && (s.ended_on === null || day.compare(s.ended_on) <= 0)) {
      const tasks = dayTasks(s.params, s.started_on, day);
      if (tasks.length) return tasks;
    }
  }
  return [];
}

/** Every planned task of `day` is done (false on a day without tasks). */
export function dayComplete(spans: PlanSpan[], done: Set<string>, day: PyDate): boolean {
  const tasks = tasksOn(spans, day);
  return tasks.length > 0 && tasks.every((t) => done.has(dayKey(day, t.code)));
}
