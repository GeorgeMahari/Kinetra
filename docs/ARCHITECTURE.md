# Kinetra — Architecture

Kinetra is a personal physical wellness assessment platform. It is a **modular monolith**: one API
(a Supabase Edge Function in TypeScript on Deno), one PostgreSQL database and one Expo (React Native)
app.

```
┌──────────────────────────┐      HTTPS / JSON       ┌────────────────────────────────────┐
│  mobile/ (Expo SDK 58)   │ ──────────────────────▶ │  supabase/functions/api (Deno)     │
│  Expo Router screens     │   /api/v1/*             │  modules/<domain>/                 │
│  TanStack Query cache    │   Bearer access token   │    routes → service → SQL          │
│  i18next (en, ro, ru)    │ ◀────────────────────── │  core: config, db, http, errors    │
│  SecureStore (tokens)    │   error envelope        │  Assessment engine (pure)          │
└──────────────────────────┘                         └─────────────────┬──────────────────┘
                                                                       │ postgres.js, one transaction per request
                                                               ┌───────▼────────┐
                                                               │ PostgreSQL     │  schema: db/sql/*.sql
                                                               └────────────────┘
```

Production runs the function on Supabase (see OPERATIONS.md). Locally the same code runs with
`deno run -A index.ts` against the Docker database.

## API modules

`supabase/functions/api` is a **domain-modular monolith**: each domain under `modules/<domain>/` owns
its routes, rules and queries, so a feature lives in one folder.

```
index.ts           entry point (Deno.serve), registers every module's routes
app.ts             request pipeline: CORS, security headers, body limit, routing, error envelope
core/              config, db (pool, per-request transaction), http (router), validation, errors,
                   security (Argon2id, JWT), rate limit, email, testing (test-only routes)
shared/            vocab (Dimension, IntensityCeiling), age, pymath (rounding rules the stored data uses)
modules/<domain>/
  routes.ts        HTTP only: validate input, authorise (auth/deps.ts), call the service
  service.ts       use cases and SQL; the only layer that talks to other domains
  rules.ts / engine/ / knowledge.json   pure, versioned rule sets (no I/O)
tests/             Deno unit tests with golden fixtures (tests/fixtures)
```

| Module | Responsibility |
|---|---|
| `core` | Settings, DB pool and per-request transaction, error envelope, security headers, body limit |
| `shared` | The vocabulary every domain speaks (eight dimensions, test intensity ceiling), age |
| `health` | Liveness and readiness probes (drive the app's offline banner) |
| `auth` | Register, login, rotating refresh tokens, logout, password policy, rate limiting, email codes |
| `users` | `/me`: profile, language, data export (assembles every domain's export), deletion |
| `consent` | Parental consent for ages 14–15 (D39) |
| `onboarding` | Sports catalogue, goals, activity profiles, readiness screening, adaptive follow-ups |
| `assessments` | Test catalogue, results (append-only, idempotent saves), measurements, overview; **engine** (pure) |
| `personalization` | What matters to each person: capacities, sport/goal/test knowledge, the battery (D43, D44) |
| `insights` | Progress series, profile map standings, general and personal recommendations |
| `progression` | Points, levels, achievements, personal bests, weekly objectives, streaks |
| `plans` | Health zones, the 8-week plan, daily tasks and targets |
| `devices` | Read-only Health Connect import into `measurements` (D38) |

**Dependency direction.** A domain that consumes another's results imports that domain's `service` (or
its pure rules); the producer never imports the consumer. Personalisation reads onboarding;
insights reads assessments, onboarding and personalisation; plans read insights and personalisation.

Every rule set is pure and versioned, and stored results keep the version that produced them.

### The assessment engine boundary

The engine is plain TypeScript with no database or HTTP code. It receives
typed inputs (results + the context they were measured in: protocol, age, sex-for-norms)
and returns typed outputs. This keeps the scientific logic exhaustively unit-testable and
makes it impossible for a future AI layer to "compute" a fitness indicator. AI, if added,
may only *explain* engine output.

Every value the engine returns carries a **provenance** tag:

| Provenance | Meaning | Example |
|---|---|---|
| `measured` | Entered from a direct measurement or test | Push-ups completed: 22 |
| `reported` | Self-reported, not tested | "I sleep about 7 hours" |
| `calculated` | Exact arithmetic on other values | BMI, HRR₆₀ = HR_end − HR_60s |
| `estimated` | Model/regression output with known error | VO₂max from the Cooper distance |
| `unknown` | Not enough data — never shown as a score | Balance not assessed |

Interpretations (for example "above average for your age group") are generated **only** when
a cited reference standard covers the user's age, sex and protocol. Otherwise the raw result
is shown with an explicit "no validated reference for this group" note.

## Database principles

- **History is append-only.** Results, measurements and assessments are never overwritten;
  a re-test creates a new row. Corrections create a new version and mark the old one superseded.
- **Measurements are generic and source-tagged** (`source = manual | healthkit | health_connect | …`)
  so wearable integrations can be added later without a schema redesign. Sources in use: `manual`
  and, since migration `0007`, `health_connect` (read-only Android import; see DECISIONS D38).
  Imports are idempotent on `(user, source, external_id)` and never become test results.
- **Protocol is part of the result.** HRR measured with active recovery is never compared
  with HRR measured with passive recovery.
- UUID primary keys; `created_at`/`updated_at` timestamps with time zone; deterministic
  constraint names (`ck_`, `fk_`, `uq_`, `ix_`); `ON DELETE CASCADE` from `users` so account
  deletion removes all personal data.

## Mobile app structure

Dependencies point one way: `app → features → components → design-system`, with `api/` used by features.

```
mobile/src/
  app/             Expo Router routes only (screens and _layout files); route flow tests in __tests__
  api/             fetch client, error mapping, one typed module per API domain
  design-system/   foundations: tokens, ThemeProvider (light/dark/automatic), preferences, motion
                   (PressableScale, haptics, entrances), visibleLoop, AppText, Icon
  components/      reusable UI with no business logic, by role
    layout/        Screen, Card, ListRow
    forms/         Button, Checkbox, Choice, SegmentedControl, TextField, DateOfBirthField, LanguagePicker
    feedback/      Notice, States (loading/error/empty/skeleton), OfflineBanner, ServerStatusBanner
    brand/         Logo, Blaze (dimension waymarks), Pictogram (trail-sign figures)
    charts/        LineChart, ProfileMap
    data/          AnimatedNumber, BandBar, IntensityMeter, PercentileRuler, ZoneBadge
  features/<domain>/   building blocks, hooks (TanStack Query) and pure logic per domain:
                   assessments, auth (AuthProvider, tokenStorage, forms), body, devices, dimensions,
                   insights, onboarding, personalization, plan, profile, progress, progression,
                   settings, today
  navigation/      TabIcon, afterSave
  i18n/            i18next setup + typed en/ro/ru dictionaries (locales/<namespace>.<lang>.ts)
  test-utils/      in-memory fake backend, Reanimated stand-in (wired in package.json "jest")
```

Conventions:
- A component used by one feature lives in that feature. `components/` holds only what several features use.
- Imports use the `@/` alias, except siblings in the same folder (`./x`) and a test importing its
  subject (`../x`).
- Tests sit next to their subject in `__tests__/`.
- There are no global `hooks/`, `utils/`, `store/` or `types/` folders. Server state is TanStack Query
  per feature, shared contracts are the `api/` types, and helpers live with the code that needs them.

Route tree (file-based; unchanged by the restructuring):

```
src/app/
  _layout.tsx               providers; Stack.Protected splits signed-out / signed-in / dev-only
  index.tsx, welcome.tsx, sign-in.tsx, sign-up.tsx, forgot-password.tsx, parental-consent.tsx
  dev-gallery.tsx           design-system reference (__DEV__ only)
  (app)/_layout.tsx         signed-in stack + offline banner
  (app)/(tabs)/             today, plan, assess, progress, profile (+ _layout: bottom tabs)
  (app)/test/[code], record/[code], result/[id], progress/[code]
  (app)/onboarding, edit-profile, sport-profile, settings, connected-data, verify-email,
        achievements, body, profile-map
```

## Error contract

Every error response looks like this:

```json
{ "error": { "code": "validation_error", "message": "…", "details": [{ "field": "email", "type": "…" }] } }
```

`code` is stable and maps to the `errors.<code>` translation key in the app, so the API
never needs the user's language to report an error.
