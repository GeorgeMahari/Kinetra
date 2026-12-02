# Changelog

## 2026-11-22: Tests first, one Physical Score, no gamification

- **Physical Score (score-1, D48).** `GET /api/v1/score`: one number from 0 to 100, from published
  norms only. Weighted areas: cardio 30, strength 25, body 20, balance 15, mobility 10. Every part is
  shown, and the score is empty rather than guessed. See SCORE.md.
- **Tests first (D49).**
  - A new user does a safety check (`POST /api/v1/onboarding/screening`), then up to 7 home tests,
    then sees the score.
  - Today is built around the score.
  - Goals and sports become optional personalisation.
- **No gamification (D50).** Points, levels, achievements, streaks and celebrations are removed from
  the API and the app.
- **plan-3.** Doses grow 5 % a week instead of 1 % a day, and Sunday is a rest day.
- **Tests.**
  - API suite: 9 score tests; progression tests removed.
  - Deno: score and plan-3 unit tests.
  - App: first-run flow tests, with the exact screening payload.

## 2026-11-22: One API, simpler repository

The product is being simplified for the company's evaluation (decisions in D47 and the plan
approved on 2026-11-22).

- **One backend.** The Supabase Edge Function is the only API. The FastAPI backend, Alembic, the
  Render blueprint, the PC tunnel scripts and the Python-to-TypeScript comparison tools are removed.
- **Migrations** are the numbered SQL files in `db/sql/`, already the exact rendering of Alembic.
- **Tests.** `tests/` is a black-box API suite: it migrates `kinetra_test`, starts the function with
  Deno and runs 175 tests over HTTP. CI runs it with the Deno unit tests, and adds ESLint for the app
  and pushes to `George`.
- **Docs.** 19 snapshot reports, audits and plans are removed. Their still-true content moved to:
  - `OPERATIONS.md`: deploy, migrations, secrets, backups;
  - `BEFORE_LAUNCH.md`: legal, safety, budget;
  - a rewritten README.

## 2026-11-21: The API runs without an email provider

Email is optional, so the function can go live on free services only.

- **`KINETRA_EMAIL_BACKEND=disabled`.** Both backends accept it, in production too, but never
  silently: it must be chosen. `deploy-function.ps1` chooses it when `RESEND_API_KEY` is not set.
- **What still works.** Sign-up and sign-in for anyone 16 or older, the profile, onboarding, tests,
  results, plans, progress, history, export and account deletion. The account stays unverified.
- **What answers 503 `email_unavailable`.** Asking for or confirming a verification code, "forgot
  password" and the reset (the same answer whether or not the account exists), and resending the
  parent's email. A 14 or 15 year old is not registered at all, instead of being left locked.
- **App.** A clear message for `email_unavailable` in English, Romanian and Russian.
- **Tests.** `backend/tests/test_email_unavailable.py` (7) runs in-process against Python and over
  HTTP against the function started with email disabled. Both pass.

## 2026-11-21: Email through Resend instead of Brevo

Brevo's phone verification could not be completed, so Resend replaces it. Nothing was deployed.

- **Edge Function.** The verification code, password reset and parental consent emails go to
  Resend's API. The only email secret is `RESEND_API_KEY`. Production refuses to start without it.
  A refused email is logged with Resend's reason, never with the key, the address or the code.
- **Python API.** The HTTPS backend for Render is now `resend`, with the same request. Gmail SMTP on
  the PC is unchanged. `python -m app.tools.send_test_email` prints Resend's answer.
- **Deploy.** `deploy-function.ps1` sets `RESEND_API_KEY` and refuses a sender on a free mailbox
  domain such as gmail.com, which Resend cannot send from. A domain you own, verified in Resend, is
  needed before the deploy.
- **Tests.** 2 new Deno tests and 3 new Python tests for the request, the refusal log and the
  production settings.

## 2026-11-20: Production database audit (Supabase only)

Full report: `docs/PRODUCTION_DATABASE_AUDIT.md`.

- **Finding.** The production data already lives only on Supabase: the schema matches the code at
  0012, and nothing exists only in the local database. What still depends on this PC is the API
  process and its tunnel.
- **API.** Production now refuses a local database host, a connection without TLS and the Docker
  password, instead of falling back to them silently. It checks the database at startup, with
  retries, and refuses to start without it. Connections are recycled and use keepalives. Refused
  settings no longer print secrets. A new `brevo` email backend works over HTTPS.
- **Deploy.** `render.yaml` is prepared but not active. The recommended route remains the Edge
  Function, which waits on two keys only you can create.
- **Tests.** `infra/supabase/cloud-only-test.ps1` passed 29/29 with the Docker database stopped and
  the API restarted midway. The backend suite passes 496 of 496.
- **Supabase.** 0012 was applied after a backup on 2026-11-19, so the "Before deploying this" steps
  below are done.

## 2026-11-19: Phase 1, independent improvements

Scope: the work in `docs/IMPLEMENTATION_PLAN.md` that needs no company decision (spider diagram,
less text, activity picker, duplicate-save protection). Out of scope and untouched: assessment-first
plan blocking, score formulas, the activity journal, Helfcode, any deployment, existing user plans
and results.

### Spider diagram (profile map)

- Each spoke now ends in the dimension's own pictogram on its trail colour (`DimensionMark`). Before,
  it was an abstract trail blaze, and cardio, strength and body shared the same "band" shape. The key
  list next to the chart uses the same marks.
- The balance icon is a figure standing on one leg, the measured test, instead of a weighing scale.
- Opening the map from Today no longer chains five movements (card spring, slide-up, zoom, regrowing
  area, staggered rows). The card dims on press, the screen fades in, and nothing else moves.
  Reduce Motion is still honoured everywhere.
- Unchanged: levels, positions, data and the tap on a key row, which still opens that dimension's
  tests. Marks and points are looked up by dimension key, never by position; a test renders the
  chart in shuffled order and checks every mark against its spoke.

### Less text up front

- A shared `Disclosure` toggle, the existing "Limits and accuracy" pattern, now also holds the
  "why this test" explanation on test pages and the evidence behind the plan's suggested focus.
- The map caption is gone from Today and shortened to one line on the map screen.
- Onboarding keeps its "why" line only where it says what to do ("Choose up to 3", "Optional") or why
  health data is asked (the safety questions).
- Unchanged: safety instructions, test steps, consent and privacy text, and result interpretation.
  Recommendation cards are unchanged too: the whole card is a tap target, and its extra lines carry
  "not a diagnosis" wording, so collapsing them needs a design decision.
- en, ro and ru were edited together.

### Activity picker

- Onboarding and the sport profile share `ActivityPicker`: a search field, the catalogue grouped by
  category, and an empty state that suggests Other.
- Search ignores case and diacritics ("inot" finds "Înot", "gheata" finds "gheață") and matches the
  name in the app's language, the English name and the code. Russian й stays its own letter.
- Unchanged: identifiers, the 10-sport limit, selection and saved data. Chosen sports stay chosen
  while the list is filtered.
- **Not done: "recently used".** No table records which activity a person actually did and when.
  - `activity_profile_sports` records sports declared as usual.
  - `activity_checkins` holds weekly totals with no activity.
  - `plan_task_completions` holds plan tasks.
  - `measurements` holds steps.

  Showing "recent" from any of these would invent history. **Proposal, for approval:** derive
  "recently used" from the activity journal once it exists (Phase H: `activity_sessions`, see
  IMPLEMENTATION_PLAN §3), as the 8 most recent distinct activities. No other new storage is needed.

### Duplicate test-result protection (D46)

- **Problem.** The app gives up after 10 s. If the server had already saved the result, tapping Save
  again created a second, identical result. Nothing existed to prevent it: no idempotency key and no
  uniqueness rule on `test_results`.
- **App.** Each measurement gets a random UUID, sent as the `Idempotency-Key` header. It is reused
  only when the same values are saved again; changed values are a new measurement with a new key.
- **Server (Python and Edge Function, identical).** The key is stored in `result_requests`
  (migration 0012, a new table; `test_results` is untouched).
  - A request with a key the user already used returns the saved result.
  - The same key for another test is refused with 409 `idempotency_key_reused`.
  - An invalid key is a 422 validation error.
  - Requests without the header behave exactly as before, so old and new app builds and servers
    work in any combination.
  - Concurrent retries are serialised by a per-key lock.
  - A daily pg_cron job, added to `db/sql/supabase/03_jobs.sql`, deletes keys older than 30 days.
- **Found on the way.** The Edge Function rejected UUIDs written as `{...}` or `urn:uuid:...`, which
  Python accepts. Fixed, with 742 golden cases exported from Pydantic.

### Tests

- The mobile Jest run is capped at half the CPU threads. One worker per thread made the router suites
  time out at random (recovery-test, auth-routing-test). Now all 196, later 213, pass in about 30 s.

### Before deploying this

- **Migration 0012 is applied only to the test database.** The SQL is in
  `db/sql/0012_result_requests.sql`.
- **The public Python API (`infra/public/start-public.ps1`) will refuse to restart** until 0012 is
  applied on Supabase. This is by design; the process running now is unaffected. To apply it, after
  your confirmation and a backup:
  1. Run `infra\supabase\backup-supabase.ps1`.
  2. Run `alembic upgrade head` as `postgres.<ref>`.
  3. Run `infra\supabase\apply-security.ps1 -SkipRole` (RLS, privileges and the new cleanup job).
- A new APK is needed for the app-side changes. The server change works with the current APK
  (it simply sends no key).

### Results

| Check | Result |
|---|---|
| Mobile Jest | 213 of 213 pass |
| Mobile `tsc --noEmit` | no errors |
| Mobile eslint, changed files | no errors; the only warnings are an import pattern already present in existing tests |
| Python API, in-process | 474 of 474 pass |
| Python suite over HTTP against the Edge Function | 470 pass, 4 skipped (need the Python process) |
| Deno tests | 13 of 13 pass, including 742 UUID and 1600 validation golden cases |
| Replay, Python vs Edge Function | 9 of 9 scenarios identical (including the new `retries`) |
| ruff, mypy, deno lint | clean |
