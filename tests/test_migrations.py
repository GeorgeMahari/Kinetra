"""The SQL migrations in db/sql build the schema the API expects, numbered without gaps."""

import pytest
from sqlalchemy import Engine, text
from sqlalchemy.exc import IntegrityError

from tests.conftest import migration_files

pytestmark = pytest.mark.db


def test_migrations_are_numbered_without_gaps() -> None:
    versions = [int(v) for v, _ in migration_files()]
    assert versions == list(range(1, len(versions) + 1))


def test_database_is_at_the_last_migration(migrated_engine: Engine) -> None:
    with migrated_engine.connect() as conn:
        version = conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    assert version == migration_files()[-1][0]


def test_email_is_unique_case_insensitively(migrated_engine: Engine) -> None:
    insert = text(
        "INSERT INTO users (id, email, password_hash, status, preferred_locale, privacy_consent_at) "
        "VALUES (gen_random_uuid(), :email, 'x', 'active', 'en', now())"
    )
    with migrated_engine.connect() as conn:
        trans = conn.begin()
        conn.execute(insert, {"email": "Ana@example.com"})
        with pytest.raises(IntegrityError):
            conn.execute(insert, {"email": "ana@EXAMPLE.com"})
        trans.rollback()


def test_profile_rejects_implausible_height(migrated_engine: Engine) -> None:
    with migrated_engine.connect() as conn:
        trans = conn.begin()
        uid = conn.execute(
            text(
                "INSERT INTO users (id, email, password_hash, status, preferred_locale, privacy_consent_at) "
                "VALUES (gen_random_uuid(), 'h@example.com', 'x', 'active', 'en', now()) RETURNING id"
            )
        ).scalar_one()
        with pytest.raises(IntegrityError):
            conn.execute(
                text(
                    "INSERT INTO user_profiles (user_id, sex_for_norms, height_cm) "
                    "VALUES (:uid, 'not_specified', 400)"
                ),
                {"uid": uid},
            )
        trans.rollback()
