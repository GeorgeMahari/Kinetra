/** Production settings: no silent fallback to the database on this computer. */
import { assertEquals, assertThrows } from "@std/assert";
import { getSettings, resetSettingsForTests } from "../core/config.ts";

const CLOUD: Record<string, string> = {
  KINETRA_ENVIRONMENT: "production",
  KINETRA_JWT_SECRET: "x".repeat(48),
  KINETRA_EMAIL_BACKEND: "resend",
  RESEND_API_KEY: "re_test_key",
  KINETRA_DB_HOST: "aws-0-eu-west-1.pooler.supabase.com",
  KINETRA_DB_PORT: "6543",
  KINETRA_DB_USER: "kinetra_app.projectref",
  KINETRA_DB_NAME: "postgres",
  KINETRA_DB_SSLMODE: "require",
  KINETRA_DB_PASSWORD: "not-a-real-password",
};
const NAMES = [
  ...Object.keys(CLOUD),
  "KINETRA_DB_ALLOW_LOCAL",
  "POSTGRES_PASSWORD",
  "KINETRA_CORS_ORIGINS",
  "KINETRA_EMAIL_FROM",
  "SMTP_USER",
  "SMTP_PASSWORD",
];

function withEnv(overrides: Record<string, string | undefined>, fn: () => void): void {
  const saved = Object.fromEntries(NAMES.map((n) => [n, Deno.env.get(n)]));
  try {
    for (const n of NAMES) Deno.env.delete(n);
    for (const [k, v] of Object.entries({ ...CLOUD, ...overrides })) if (v !== undefined) Deno.env.set(k, v);
    resetSettingsForTests();
    fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
    resetSettingsForTests();
  }
}

Deno.test("production accepts the Supabase pooler over TLS", () => {
  withEnv({}, () => assertEquals(getSettings().db.host, CLOUD.KINETRA_DB_HOST));
});

Deno.test("production never falls back to the local database", () => {
  for (const host of ["127.0.0.1", "localhost", "::1", "db", undefined]) {
    withEnv({ KINETRA_DB_HOST: host }, () => {
      assertThrows(() => getSettings(), Error, "local database host");
    });
  }
});

Deno.test("production needs TLS to the database", () => {
  for (const mode of [undefined, "disable", "prefer"]) {
    withEnv({ KINETRA_DB_SSLMODE: mode }, () => {
      assertThrows(() => getSettings(), Error, "KINETRA_DB_SSLMODE");
    });
  }
});

Deno.test("production never uses the local Docker password", () => {
  withEnv({ KINETRA_DB_PASSWORD: undefined, POSTGRES_PASSWORD: "local-docker" }, () => {
    const err = assertThrows(() => getSettings(), Error, "KINETRA_DB_PASSWORD");
    assertEquals(err.message.includes("local-docker"), false);
  });
});

Deno.test("production needs Resend and its key, and never names the key in the error", () => {
  for (const overrides of [{ KINETRA_EMAIL_BACKEND: "console" }, { RESEND_API_KEY: undefined }]) {
    withEnv(overrides, () => {
      assertThrows(() => getSettings(), Error, "RESEND_API_KEY");
    });
  }
  withEnv({ KINETRA_EMAIL_BACKEND: "brevo" }, () => {
    const err = assertThrows(() => getSettings(), Error, "KINETRA_EMAIL_BACKEND");
    assertEquals(err.message.includes("re_test_key"), false);
  });
  withEnv({}, () => assertEquals(getSettings().emailBackend, "resend"));
});

Deno.test("CORS origins are read as a JSON list or a plain comma-separated list", () => {
  // Windows PowerShell 5.1 strips the quotes of a JSON list passed to the CLI; that crashed the
  // deployed function at boot.
  const cases: [string, string[]][] = [
    ['["https://a.example","https://b.example"]', ["https://a.example", "https://b.example"]],
    ["https://a.example", ["https://a.example"]],
    ["https://a.example, https://b.example", ["https://a.example", "https://b.example"]],
    ["[https://a.example]", ["https://a.example"]],
  ];
  for (const [raw, expected] of cases) {
    withEnv({ KINETRA_CORS_ORIGINS: raw }, () => assertEquals(getSettings().corsOrigins, expected));
  }
});

Deno.test("production can run with email explicitly disabled, without a key", () => {
  withEnv({ KINETRA_EMAIL_BACKEND: "disabled", RESEND_API_KEY: undefined }, () => {
    assertEquals(getSettings().emailBackend, "disabled");
  });
});

Deno.test("production can send through Gmail SMTP, from the signed-in mailbox by default", () => {
  withEnv({ KINETRA_EMAIL_BACKEND: "smtp", RESEND_API_KEY: undefined, SMTP_USER: "k@gmail.com", SMTP_PASSWORD: "app pass" }, () => {
    const s = getSettings();
    assertEquals(s.emailBackend, "smtp");
    assertEquals(s.smtp, { host: "smtp.gmail.com", port: 465, user: "k@gmail.com", password: "app pass" });
    assertEquals(s.emailFrom, "Kinetra <k@gmail.com>");
  });
});

Deno.test("production refuses SMTP without its password, never naming the password", () => {
  withEnv({ KINETRA_EMAIL_BACKEND: "smtp", RESEND_API_KEY: undefined, SMTP_USER: "k@gmail.com", SMTP_PASSWORD: undefined }, () => {
    const err = assertThrows(() => getSettings());
    assertEquals(String(err).includes("SMTP_PASSWORD"), true);
  });
});

Deno.test("a local database in production must be asked for explicitly", () => {
  withEnv({ KINETRA_DB_HOST: "127.0.0.1", KINETRA_DB_SSLMODE: undefined, KINETRA_DB_ALLOW_LOCAL: "true" }, () => {
    assertEquals(getSettings().db.host, "127.0.0.1");
  });
});
