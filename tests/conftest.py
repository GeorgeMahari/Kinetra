"""API test suite: black-box HTTP tests against the Kinetra API (the Supabase Edge Function).

By default the suite starts the function locally (`deno run`) on a free port. The function uses the
dedicated test database (KINETRA_TEST_DB_NAME, default `kinetra_test`), which is wiped and migrated
from `db/sql/` at session start, so it must never be the development database.

KINETRA_TEST_API_URL points the suite at a server that is already running instead. That server must
use the same test database with KINETRA_ENVIRONMENT=test. The schema is then only brought up to date,
never recreated, because the server already holds connections to it.
"""

import os
import re
import shutil
import socket
import subprocess
import time
import urllib.request
from collections.abc import Iterator
from pathlib import Path

import psycopg
import pytest
from sqlalchemy import URL, Engine, create_engine, text
from sqlalchemy.exc import OperationalError

from tests.http_client import HttpClient

ROOT = Path(__file__).resolve().parent.parent
MIGRATIONS = ROOT / "db" / "sql"
FUNCTION_DIR = ROOT / "supabase" / "functions" / "api"

# Defaults of the function's settings (supabase/functions/api/core/config.ts) that tests rely on.
LOGIN_RATE_LIMIT_ATTEMPTS = 10
MIN_AGE_WITH_PARENTAL_CONSENT = 14

EXTERNAL_API_URL = os.environ.get("KINETRA_TEST_API_URL", "").strip()
TABLES = (
    "users, user_profiles, refresh_tokens, user_goals, activity_profiles, activity_profile_sports, "
    "readiness_screenings, onboarding_states, test_results, measurements, activity_checkins, "
    "user_achievements, auth_codes, parental_consents, rate_limit_events"
)


def db_password() -> str:
    return os.environ.get("KINETRA_DB_PASSWORD") or os.environ.get("POSTGRES_PASSWORD", "")


def db_settings() -> dict[str, str]:
    return {
        "host": os.environ.get("KINETRA_DB_HOST", "127.0.0.1"),
        "port": os.environ.get("KINETRA_DB_PORT", "5433"),
        "user": os.environ.get("KINETRA_DB_USER", "kinetra"),
        "dbname": os.environ.get("KINETRA_TEST_DB_NAME", "kinetra_test"),
    }


def migration_files() -> list[tuple[str, Path]]:
    """The numbered migrations in db/sql, in order, as (version, path)."""
    files = []
    for path in sorted(MIGRATIONS.glob("[0-9][0-9][0-9][0-9]_*.sql")):
        files.append((path.name[:4], path))
    return files


def migrate(conninfo: dict[str, str], *, from_scratch: bool) -> None:
    """Applies db/sql migrations newer than the database's version (each file is one transaction)."""
    with psycopg.connect(**conninfo, password=db_password(), autocommit=True, connect_timeout=3) as conn:
        if from_scratch:
            conn.execute("DROP SCHEMA public CASCADE")
            conn.execute("CREATE SCHEMA public")
        has_version = conn.execute("SELECT to_regclass('public.alembic_version')").fetchone()
        current = None
        if has_version and has_version[0]:
            row = conn.execute("SELECT version_num FROM alembic_version").fetchone()
            current = row[0] if row else None
        for version, path in migration_files():
            if current is not None and version <= current:
                continue
            sql = path.read_text(encoding="utf-8-sig")
            conn.execute(sql.encode())


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def wait_until_live(base_url: str, proc: subprocess.Popen[bytes] | None, seconds: float = 90) -> None:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if proc is not None and proc.poll() is not None:
            raise RuntimeError(f"the API process exited with code {proc.returncode}")
        try:
            with urllib.request.urlopen(base_url + "/api/v1/health/live", timeout=2) as resp:  # noqa: S310
                if resp.status == 200:
                    return
        except OSError:
            pass
        time.sleep(0.3)
    raise RuntimeError(f"the API did not start at {base_url}")


def start_function(
    extra_env: dict[str, str] | None = None,
) -> tuple[str, subprocess.Popen[bytes]]:
    """Runs the Edge Function locally against the test database and returns its base URL."""
    port = free_port()
    s = db_settings()
    env = {
        **os.environ,
        "PORT": str(port),
        "KINETRA_ENVIRONMENT": "test",
        "KINETRA_DB_HOST": s["host"],
        "KINETRA_DB_PORT": s["port"],
        "KINETRA_DB_USER": s["user"],
        "KINETRA_DB_NAME": s["dbname"],
        "KINETRA_DB_PASSWORD": db_password(),
        **(extra_env or {}),
    }
    deno = shutil.which("deno")
    if deno is None:
        pytest.skip("Deno is not installed; the API suite starts the function with it")
    log = open(ROOT / "tests" / f".api-{port}.log", "wb")  # noqa: SIM115 (closed with the process)
    proc = subprocess.Popen(  # noqa: S603 (fixed arguments)
        [deno, "run", "-A", "index.ts"],
        cwd=FUNCTION_DIR,
        env=env,
        stdout=log,
        stderr=subprocess.STDOUT,
    )
    base_url = f"http://127.0.0.1:{port}"
    try:
        wait_until_live(base_url, proc)
    except Exception:
        stop_function(proc)
        raise
    return base_url, proc


def stop_function(proc: subprocess.Popen[bytes]) -> None:
    proc.terminate()
    try:
        proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        proc.kill()


@pytest.fixture(scope="session")
def test_db_url() -> URL:
    s = db_settings()
    if not re.match(r"^kinetra_test", s["dbname"]):
        pytest.fail("Refusing to run: the test database name must start with 'kinetra_test'")
    if not db_password():
        pytest.skip("POSTGRES_PASSWORD is not set; skipping database tests")
    return URL.create(
        "postgresql+psycopg",
        username=s["user"],
        password=db_password(),
        host=s["host"],
        port=int(s["port"]),
        database=s["dbname"],
    )


@pytest.fixture(scope="session")
def migrated_engine(test_db_url: URL) -> Iterator[Engine]:
    try:
        migrate(db_settings(), from_scratch=not EXTERNAL_API_URL)
    except psycopg.OperationalError as exc:
        pytest.skip(f"Test database unreachable: {exc}")
    engine = create_engine(test_db_url, connect_args={"connect_timeout": 3})
    yield engine
    engine.dispose()


@pytest.fixture(scope="session")
def api_url(migrated_engine: Engine) -> Iterator[str]:
    """The base URL of the API under test (started after the schema is in place)."""
    if EXTERNAL_API_URL:
        wait_until_live(EXTERNAL_API_URL, None, seconds=10)
        yield EXTERNAL_API_URL
        return
    base_url, proc = start_function()
    yield base_url
    stop_function(proc)


@pytest.fixture
def client(api_url: str) -> HttpClient:
    return HttpClient(api_url)


@pytest.fixture
def api(migrated_engine: Engine, api_url: str) -> HttpClient:
    """API client on the clean test database (all tables emptied before each test)."""
    try:
        with migrated_engine.begin() as conn:
            conn.execute(text(f"TRUNCATE {TABLES} CASCADE"))
    except OperationalError as exc:
        pytest.skip(f"Test database unreachable: {exc.orig}")
    return HttpClient(api_url)
