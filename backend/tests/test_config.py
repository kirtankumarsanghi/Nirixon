"""Tests for Settings.database_url normalization."""

from __future__ import annotations

import pytest
from app.config import Settings
from asyncpg.connect_utils import SSLMode
from sqlalchemy.dialects.postgresql.asyncpg import PGDialect_asyncpg
from sqlalchemy.engine.url import make_url


@pytest.mark.parametrize(
    ("raw_url", "expected_query"),
    [
        ("postgres://u:p@h:5432/db?sslmode=require", {"ssl": "require"}),
        ("postgresql://u:p@h:5432/db?sslmode=no-verify", {"ssl": "require"}),
        ("postgresql://u:p@h:5432/db?sslmode=required", {"ssl": "require"}),
        ("postgresql://u:p@h:5432/db?sslmode=true", {"ssl": "require"}),
        ("postgresql://u:p@h:5432/db?ssl=true", {"ssl": "require"}),
        ("postgresql://u:p@h:5432/db?ssl=false", {"ssl": "disable"}),
        ("postgresql+asyncpg://u:p@h:5432/db?sslmode=disable", {"ssl": "disable"}),
        ("postgresql://u:p@h:5432/db?sslmode=0", {"ssl": "disable"}),
        ("postgresql://u:p@h:5432/db?sslmode=", {"ssl": "prefer"}),
        (
            '"postgresql://u:p@h:5432/db?sslmode=REQUIRE&channel_binding=require"',
            {"ssl": "require"},
        ),
        (
            "postgresql://u:p@h:5432/db?sslmode=verify-full&channel_binding=require",
            {"ssl": "require"},
        ),
        (
            "postgresql://u:p@h:5432/db?sslmode=prefer&ssl=require",
            {"ssl": "require"},
        ),
        (
            "postgresql://u:p@h:6543/db?pgbouncer=true&sslmode=no-verify&connect_timeout=15&schema=public",
            {"ssl": "require", "prepared_statement_cache_size": "0"},
        ),
    ],
)
def test_normalize_database_url_converts_scheme_and_sslmode(
    monkeypatch: pytest.MonkeyPatch,
    raw_url: str,
    expected_query: dict[str, str],
) -> None:
    monkeypatch.delenv("PGSSLMODE", raising=False)
    monkeypatch.delenv("PGSSLROOTCERT", raising=False)
    monkeypatch.setattr("app.config._has_pg_root_cert", lambda: False)

    settings = Settings(DATABASE_URL=raw_url)
    parsed = make_url(settings.database_url)
    assert parsed.drivername == "postgresql+asyncpg"
    assert dict(parsed.query) == expected_query

    # Verify SQLAlchemy asyncpg dialect + asyncpg SSLMode parser accept the result
    _, connect_opts = PGDialect_asyncpg().create_connect_args(parsed)
    assert "sslmode" not in connect_opts
    assert SSLMode.parse(connect_opts["ssl"]) in set(SSLMode)


def test_normalize_database_url_sanitizes_pgsslmode_env(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("PGSSLMODE", "no-verify")
    monkeypatch.setattr("app.config._has_pg_root_cert", lambda: False)

    settings = Settings(DATABASE_URL="postgresql://u:p@h:5432/db")
    parsed = make_url(settings.database_url)
    assert dict(parsed.query) == {"ssl": "require"}
