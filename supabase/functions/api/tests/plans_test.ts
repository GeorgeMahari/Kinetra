/**
 * Plan rules. Focus, parameters and targets against golden cases exported from Python before its
 * removal (unchanged since); the plan-3 schedule (weekly growth, rest day) by hand.
 */
import { assert, assertEquals } from "@std/assert";
import { PyDate } from "../core/validation.ts";
import * as rules from "../modules/plans/rules.ts";
import * as targets from "../modules/plans/targets.ts";

const cases = JSON.parse(
  await Deno.readTextFile(new URL("./fixtures/plan_cases.json", import.meta.url)),
);
const canon = (x: unknown) =>
  JSON.stringify(x, (_k, val) => (typeof val === "number" ? Number(val) : val instanceof Map ? Object.fromEntries(val) : val));
function report(bad: string[], total: number) {
  if (bad.length) console.log(bad.slice(0, 4).join("\n"));
  assertEquals(bad.length, 0, `${bad.length} of ${total} cases differ`);
}

Deno.test("focus and parameters match the golden cases", () => {
  const bad: string[] = [];
  for (const c of cases.focus) {
    const focus = rules.chooseFocus(c.levels, c.relevance);
    const p = rules.makeParams(focus[0], focus[1], c.levels, c.ceiling, c.adult);
    const got = { focus, params: p };
    const want = { focus: c.focus, params: c.params };
    if (canon(got) !== canon(want)) bad.push(`${JSON.stringify(c.levels)} ${JSON.stringify(c.relevance)}\n want ${canon(want)}\n got  ${canon(got)}`);
  }
  report(bad, cases.focus.length);
});

Deno.test("targets match Python", () => {
  // deno-lint-ignore no-explicit-any
  const fns: Record<string, (...a: any[]) => targets.Target | null> = {
    cooper: targets.cardioFromCooper,
    resting_hr: targets.restingHr,
    chair_stand: targets.chairStand,
    plank: targets.plank,
    pushups: (r, v, a, s) => targets.pushups(r, v === null ? "None" : String(v), a, s),
    sit_reach: targets.sitReach,
    stance: targets.stance,
    recovery: targets.recovery,
    waist: targets.waist,
  };
  const bad: string[] = [];
  let total = 0;
  for (const c of cases.targets) {
    for (const [k, { args, target }] of Object.entries(c) as [string, { args: unknown[]; target: unknown }][]) {
      total++;
      const t = fns[k](...args);
      const got = t ? { ...t, targetIsFloat: undefined } : null;
      if (canon(got) !== canon(target)) bad.push(`${k}(${JSON.stringify(args)})\n want ${canon(target)}\n got  ${canon(got)}`);
    }
  }
  report(bad, total);
});

const P: rules.PlanParams = {
  primary: "strength",
  secondary: "cardio",
  ceiling: "submaximal",
  base: { sit_to_stand: 10, plank: 30, steady_cardio: 20, daily_steps: 7000, brisk_walk: 25 },
};
const MONDAY = new PyDate(2026, 11, 23);

Deno.test("doses stay the same all week and grow 5 % each new week, up to the cap", () => {
  for (let i = 0; i < 7; i++) assertEquals(rules.dose(P, "sit_to_stand", i), 10);
  assertEquals(rules.dose(P, "sit_to_stand", 7), 10); // 10 x 1.05 = 10.5, rounded half to even
  assertEquals(rules.dose(P, "sit_to_stand", 14), 11); // 11.025
  assertEquals(rules.dose(P, "plank", 7 * 7), 40); // 30 x 1.05^7 = 42.2 -> steps of 5 s
  assertEquals(rules.dose(P, "daily_steps", 7 * 7), 9800); // 7000 x 1.05^7 = 9849.7 -> steps of 100
  const capped = { ...P, base: { ...P.base, sit_to_stand: 24 } };
  assertEquals(rules.dose(capped, "sit_to_stand", 7 * 7), 25);
  // Eight weeks grow the load by about 41 %, not the 75 % of the former 1 % a day.
  assert(Math.abs(1.05 ** 7 - 1.407) < 0.001);
});

Deno.test("a week has the focus three times, the second focus twice, an easy day and a rest day", () => {
  const week = Array.from({ length: 7 }, (_, i) => rules.dayTasks(P, MONDAY, MONDAY.addDays(i)).map((t) => t.code));
  assertEquals(week, [
    ["sit_to_stand", "plank"],
    ["steady_cardio"],
    ["sit_to_stand", "plank"],
    ["steady_cardio"],
    ["sit_to_stand", "plank"],
    ["daily_steps"],
    [],
  ]);
  assert(rules.isRestDay(P, MONDAY, MONDAY.addDays(6)));
  assert(!rules.isRestDay(P, MONDAY, MONDAY.addDays(5)));
  // Outside the 8 weeks there is nothing, and no rest day either.
  assertEquals(rules.dayTasks(P, MONDAY, MONDAY.addDays(8 * 7)), []);
  assert(!rules.isRestDay(P, MONDAY, MONDAY.addDays(8 * 7 + 6)));
});

Deno.test("tasks carry no points", () => {
  for (const t of rules.dayTasks(P, MONDAY, MONDAY)) assertEquals("points" in t, false);
});
