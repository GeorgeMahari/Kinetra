# Operations

How the running system is deployed, changed, backed up and kept alive. App releases (OTA updates and
APKs) are in [OTA_UPDATE_AND_RELEASE_WORKFLOW.md](OTA_UPDATE_AND_RELEASE_WORKFLOW.md).

## What runs where

| Part | Where | Notes |
|---|---|---|
| API | Supabase Edge Function `api`: `https://vrdwcgzcgukzmyzyuedm.supabase.co/functions/v1/api` | Deno, `supabase/functions/api`. Live since 2026-11-21. |
| Database | Supabase Postgres (EU, Session Pooler) | The function logs in as `kinetra_app` (no superuser, RLS applies). |
| Parental consent page | GitHub Pages (`site/`, workflow `pages.yml`) | Static page. The parent's decision goes to the API. |
| App updates | Expo (EAS Update, EAS Build) | See the release document. |
| Keep-alive | GitHub Actions `keepalive.yml`, twice a week | A free Supabase project pauses after 7 days without activity. The workflow runs only from `main`. |

Email is **disabled** for now (`KINETRA_EMAIL_BACKEND=disabled`), so the free plans are enough. While
email is off:
- verification codes, password reset and the parent's email answer `503 email_unavailable`;
- 14- and 15-year-olds cannot register, because their account needs the parent's email;
- everything else works.

Turning email on needs a domain verified in Resend and the `RESEND_API_KEY` user variable, then a
deploy.

## Secrets

None is in the repository. Each lives in a user environment variable on the owner's PC and, when the
function needs it at run time, in an encrypted Supabase function secret.

| Secret | Used for |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | The CLI, only to deploy and set secrets. It is never a function secret. |
| `KINETRA_JWT_SECRET` | Signing access tokens (function secret). |
| `KINETRA_APP_DB_PASSWORD` | The `kinetra_app` database login (function secret `KINETRA_DB_PASSWORD`). |
| `SUPABASE_DB_PASSWORD` | The admin login, for backups and schema changes only. |
| `RESEND_API_KEY` | Email, when it is turned on. |

Non-secret settings for the scripts (pooler host, user, email sender) are in
`infra/supabase/.env.supabase`, which git ignores. The template is `infra/supabase/supabase.env.example`.

## Deploying the API

```powershell
powershell -ExecutionPolicy Bypass -File infra\supabase\deploy-function.ps1
```

The script sets the function secrets from your user variables and deploys. Then check the function
against its URL:

```powershell
# The smoke test also checks the database, as the app's role through the Session Pooler:
$env:KINETRA_DB_HOST = 'aws-0-eu-west-1.pooler.supabase.com'; $env:KINETRA_DB_PORT = '5432'
$env:KINETRA_DB_USER = 'kinetra_app.vrdwcgzcgukzmyzyuedm'; $env:KINETRA_DB_NAME = 'postgres'; $env:KINETRA_DB_SSLMODE = 'require'
$env:KINETRA_DB_PASSWORD = [Environment]::GetEnvironmentVariable('KINETRA_APP_DB_PASSWORD', 'User')
tests\.venv\Scripts\python infra\supabase\smoke_test.py https://vrdwcgzcgukzmyzyuedm.supabase.co/functions/v1/api
powershell -ExecutionPolicy Bypass -File infra\supabase\probe-client-ip.ps1
tests\.venv\Scripts\python infra\supabase\login_load_probe.py https://vrdwcgzcgukzmyzyuedm.supabase.co/functions/v1/api
```

Results of the first deploy (2026-11-21):
- smoke test: 24 of 24;
- forged `X-Forwarded-For`: still rate limited;
- 23 sign-ins: median 2.8 s, max 3.8 s, at most 79 MB of the 256 MB limit.

The app's request timeout is 10 s.

Platform limits that matter:
- **CPU, 2 s per request.** Each sign-in verifies an Argon2id hash (64 MiB, t=3, p=4) in
  WebAssembly, about 0.3 s of CPU.
- **Memory, 256 MB.**
- **Idle workers stop.** A cold start adds about a second.

## Changing the database schema

The schema is changed only by numbered SQL files in `db/sql/` (`0001_…` to `0012_…`, then `0013_…`).
Each file:
- is one transaction;
- updates the version in `alembic_version`, a table name kept from the former Alembic setup.

The API test suite rebuilds `kinetra_test` from these files, and CI does the same, so a migration is
tested before it reaches production.

To apply a migration to production:
1. Show the script and get the owner's approval.
2. Take a backup (below).
3. Run the file as the admin user with `psql`, a `postgres:17-alpine` container, or the Supabase SQL
   editor.
4. Run `infra/supabase/apply-security.ps1 -SkipRole`, so new tables get the `kinetra_app` privileges
   and RLS.
5. Update `~/.claude/db-docs/Kinetra.md`.

`db/sql/supabase/` holds the production-only setup: the `kinetra_app` role, privileges and RLS, and the
`pg_cron` jobs. `apply-security.ps1` applies it.

## Backups and restore

- **Supabase.** This command writes `db/backups/supabase_<date>.dump`, which git ignores:
  ```powershell
  powershell -ExecutionPolicy Bypass -File infra\supabase\backup-supabase.ps1
  ```
  It runs `pg_dump` in a PostgreSQL 17 container, so the file restores on 17. The free plan keeps
  no point-in-time backups, so take one before every schema change.
- **Local.**
  ```powershell
  docker exec kinetra-db-1 pg_dump -U kinetra -d kinetra -Fc > db\backups\kinetra_<date>.dump
  ```
- **Restore into an empty project:**
  1. Apply `db/sql/0001…` to the last file in order.
  2. Run `apply-security.ps1`.
  3. Run this with the same client container:
     ```
     pg_restore --data-only --single-transaction --exclude-table-data=sports --exclude-table-data=alembic_version
     ```

  Restoring over existing data replaces it, so it needs a fresh backup and an explicit decision.

## Local development

```powershell
docker compose up -d db                                  # PostgreSQL 18 on 127.0.0.1:5433
cd supabase\functions\api
deno run -A index.ts                                     # API on http://127.0.0.1:8000
```

The database password comes only from the `POSTGRES_PASSWORD` user variable. A new database starts
empty: apply the files in `db/sql/` in order (see the README).
