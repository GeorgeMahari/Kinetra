# Kinetra

**Know your body's full spectrum.** Kinetra is a physical wellness assessment app. A new user does a
short battery of simple tests at home. Kinetra turns the results into a **Physical Score** and a
profile across the physical dimensions, then tracks how they change over time.

> Kinetra provides general wellness information. It is not a medical device and does not diagnose.

| Part | Stack |
|---|---|
| `mobile/` | Expo SDK 58 · React Native 0.88 · TypeScript (strict) · Expo Router · TanStack Query · i18next |
| `supabase/functions/api/` | The API: TypeScript on Deno, deployed as a Supabase Edge Function |
| `db/sql/` | The database schema: numbered SQL migrations for PostgreSQL |
| `tests/` | Black-box API test suite (pytest over HTTP) |

Docs: [index](docs/README.md) · [Architecture](docs/ARCHITECTURE.md) · [Science](docs/SCIENCE.md) ·
[Operations](docs/OPERATIONS.md) · [Decisions](docs/DECISIONS.md) · [Before launch](docs/BEFORE_LAUNCH.md)

## What it does

- **First tests.** Before anything else, a new user does a short battery of tests with clear
  instructions, safety notes and timers. A safety screening caps how intense the tests may be.
- **Physical Score.** One score from 0 to 100, built from age- and sex-specific published norms. A
  level per dimension explains it.
  - Every value is labelled measured, calculated or estimated.
  - Comparisons use only cited references.
- **Profile, plan and progress.** The profile is built around the results. A small weekly plan
  targets the weakest dimension. A retest shows the change.
- **Languages:** English, Romanian and Russian, plus light and dark themes. Export and deletion of
  all your data.

## Quick start on the Android emulator

One command (or a double-click on `tools\start-dev.cmd`) starts the database, the API on port 8010,
the emulator and Metro, and opens the app in Expo Go:

```powershell
tools\start-dev.cmd      # stop everything: tools\stop-dev.cmd
```

The API uses the `kinetra_test` database (the test suite rebuilds it, so keep nothing there).

## Prerequisites

- Docker Desktop (local PostgreSQL)
- Deno 2.x (the API)
- Node.js **22.13+ or 24.x** (Expo SDK 58 requirement). With nvm-windows: `nvm use 24.13.0`.
- Python 3.11+ (only for the API test suite)

## 1. Database

The database password is **never stored in a file**. Set it once as a user environment variable, then
open a new terminal:

```powershell
setx POSTGRES_PASSWORD "<choose-a-local-password>"
```

```bash
docker compose up -d db           # PostgreSQL 18 on 127.0.0.1:5433, data in the kinetra_pgdata volume
```

A new database starts empty. Apply the migrations in order:

```powershell
Get-ChildItem db\sql\0*.sql | Sort-Object Name | ForEach-Object {
  Get-Content $_ -Raw | docker exec -i kinetra-db-1 psql -U kinetra -d kinetra -v ON_ERROR_STOP=1 }
```

## 2. API

```bash
cd supabase/functions/api
deno run -A index.ts              # http://127.0.0.1:8000, health: /api/v1/health/ready
```

Optional in development, required in production: set a token signing key with
`setx KINETRA_JWT_SECRET "<long random value>"`. Without it, a random key is generated at each
start, so restarting the API signs everybody out.

The deployed API is at `https://vrdwcgzcgukzmyzyuedm.supabase.co/functions/v1/api`. See
[OPERATIONS.md](docs/OPERATIONS.md).

## 3. Mobile

```bash
cd mobile
npm install
cp .env.example .env              # EXPO_PUBLIC_API_URL: local API, or the deployed one
npx expo start                    # press w for web, a for Android, or scan with Expo Go
```

### Android emulator

The local API listens only on 127.0.0.1. The emulator, or a phone over USB, reaches it through an
ADB tunnel:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:8000 tcp:8000
cd mobile; npx expo start --android
```

Expo Go is enough for everything except **Connected data (Health Connect)**, which needs a
development build (`npx expo run:android`).

## Tests and checks

See [TESTING.md](docs/TESTING.md). In short:

```bash
cd supabase/functions/api && deno task test && deno lint
tests/.venv/Scripts/python -m pytest tests          # starts the function itself; wipes kinetra_test only
cd mobile && npm test && npm run typecheck && npx expo lint
```
