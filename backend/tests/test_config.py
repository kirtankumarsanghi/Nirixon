"""Tests for Settings.database_url normalization."""

from __future__ import annotations

from sqlalchemy.engine.url import make_url

from app.config import Settings


def test_normalize_database_url_converts_scheme_and_sslmode() -> None:
    cases = [
        (
            "postgres://u:p@h:5432/db?sslmode=require",
            "postgresql+asyncpg",
            {"ssl": "require"},
        ),
        (
            "postgresql://u:p@h:5432/db?sslmode=verify-full&channel_binding=require",
            "postgresql+asyncpg",
            {"ssl": "verify-full"},
        ),
        (
            "postgresql+asyncpg://u:p@h:5432/db?sslmode=disable",
            "postgresql+asyncpg",
            {"ssl": "disable"},
        ),
        (
            "postgresql://u:p@h:5432/db?sslmode=prefer&ssl=require",
            "postgresql+asyncpg",
            {"ssl": "require"},
        ),
    ]
    for raw_url, expected_driver, expected_query in cases:
        settings = Settings(DATABASE_URL=raw_url)
        parsed = make_url(settings.database_url)
        assert parsed.drivername == expected_driver
        assert dict(parsed.query) == expected_query
