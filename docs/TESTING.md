# Testing strategy

## Layers

| Layer | What | Where | Database |
|---|---|---|---|
| API rules (unit) | Engine, validation, plans, personalisation and rounding against golden cases; config refusals; email | `supabase/functions/api/tests/*_test.ts` (Deno) | No |
| API (black box) | Each module over real HTTP against the running function: validation, ownership, history, export, cascade deletion, parental consent, recovery, email disabled, concurrency | `tests/test_*_api.py` (pytest) | `kinetra_test` |
| Migrations | `db/sql` numbered without gaps, the database at the last version, constraints | `tests/test_migrations.py` | `kinetra_test` |
| HTTP hardening | Security headers, 413 for large bodies, error envelope | `tests/test_security_hardening.py`, `test_health_and_errors.py` | No |
| End-to-end | One user through every module, then deletion leaving zero rows; heavy-account performance budget | `tests/test_journey.py` | `kinetra_test` |
| Mobile units | Validation, form parsing, flow logic, recommendation text, chart ticks | `mobile/src/**/__tests__` | — |
| Mobile components and flows | Real route tree with an in-memory fake API: boot, protected routes, onboarding, test recording, dashboard | `mobile/src/app/__tests__`, `__tests__/*-test.tsx` | — |
| Deployed | Smoke test, client-IP probe, sign-in load against the live function | `infra/supabase/` (see OPERATIONS.md) | Production, throwaway accounts |

## Rules for writing tests

- Scientific calculations are tested against values computed by hand, and boundaries are tested
  exactly at the cut-points.
- Every "no interpretation" path is tested, so the product never invents a classification. Examples:
  - outside the age range;
  - sex not specified;
  - test stopped early.
- Privacy: each module has an isolation test (user B never sees user A) and is covered by the cascade
  deletion check.
- Mobile flow tests assert the exact request body sent, so a skipped answer stays absent (never `0`).
- Bugs get a regression test first.

## Running

```bash
# API: Deno unit tests, lint and types
cd supabase/functions/api && deno task test && deno lint && deno check index.ts

# API: black-box suite. It wipes and migrates kinetra_test from db/sql, then starts the function
# with deno on a free port. It needs POSTGRES_PASSWORD and `docker compose up -d db`.
python -m venv tests/.venv && tests/.venv/Scripts/pip install -r tests/requirements.txt   # once
tests/.venv/Scripts/python -m pytest tests

# mobile
cd mobile && npm test && npm run typecheck && npx expo lint && npx expo-doctor
```

`KINETRA_TEST_API_URL=<url>` runs the suite against a function that is already running on the same
test database. Run one suite at a time: two runs against `kinetra_test` block each other.
