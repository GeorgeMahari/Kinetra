/** D58: who must confirm their email before using the app. */
import { assertEquals } from "@std/assert";
import { resetSettingsForTests } from "../core/config.ts";
import { mustVerifyEmail } from "../modules/auth/deps.ts";
import { PyDateTime } from "../core/validation.ts";

const NAMES = ["KINETRA_ENVIRONMENT", "KINETRA_EMAIL_BACKEND", "KINETRA_REQUIRE_EMAIL_VERIFICATION"];

function withEnv(env: Record<string, string>, fn: () => void): void {
  const saved = Object.fromEntries(NAMES.map((n) => [n, Deno.env.get(n)]));
  try {
    for (const n of NAMES) Deno.env.delete(n);
    for (const [k, v] of Object.entries({ KINETRA_ENVIRONMENT: "development", ...env })) Deno.env.set(k, v);
    resetSettingsForTests();
    fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
    resetSettingsForTests();
  }
}

const unverified = { email_verified_at: null };
const verified = { email_verified_at: PyDateTime.fromEpochMicros(1_700_000_000_000_000n, 0) };

Deno.test("an unconfirmed email blocks the app when the rule is on and email works", () => {
  withEnv({ KINETRA_EMAIL_BACKEND: "console", KINETRA_REQUIRE_EMAIL_VERIFICATION: "true" }, () => {
    assertEquals(mustVerifyEmail(unverified), true);
    assertEquals(mustVerifyEmail(verified), false);
  });
});

Deno.test("with email disabled nobody is locked out, even with the rule on", () => {
  withEnv({ KINETRA_EMAIL_BACKEND: "disabled", KINETRA_REQUIRE_EMAIL_VERIFICATION: "true" }, () => {
    assertEquals(mustVerifyEmail(unverified), false);
  });
});

Deno.test("the rule is off unless asked for", () => {
  withEnv({ KINETRA_EMAIL_BACKEND: "console" }, () => {
    assertEquals(mustVerifyEmail(unverified), false);
  });
});
