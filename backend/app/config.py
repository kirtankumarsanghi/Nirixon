"""
Stage 4 — Application settings.

CORS and session-repo choice are config-driven so production never inherits
dev defaults by accident.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_ROOT = Path(__file__).resolve().parents[1]
_REPO_ROOT = _BACKEND_ROOT.parent

_ASYNCPG_ALLOWED_QUERY_KEYS = frozenset(
    {
        "ssl",
        "prepared_statement_cache_size",
        "target_session_attrs",
        "krbsrvname",
        "gsslib",
        "passfile",
        "service",
        "servicefile",
    }
)


def _has_pg_root_cert() -> bool:
    import os

    env_cert = os.getenv("PGSSLROOTCERT")
    if env_cert and Path(env_cert).is_file():
        return True
    try:
        return (Path.home() / ".postgresql" / "root.crt").is_file()
    except RuntimeError:
        return False


def _normalize_asyncpg_ssl(raw: str) -> str:
    val = raw.strip().strip('"').strip("'").lower().replace("_", "-")
    if val in {"disable", "disabled", "false", "0", "no", "off"}:
        return "disable"
    if val == "allow":
        return "allow"
    if val in {"prefer", "preferred", ""}:
        return "prefer"
    if val in {"verify-ca", "verify-full"}:
        return val if _has_pg_root_cert() else "require"
    # Covers "require", "required", "no-verify", "true", "1", "yes", "on", etc.
    return "require"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_REPO_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Nirixon API"
    environment: str = Field(default="development", alias="ENVIRONMENT")
    debug: bool = Field(default=False, alias="NIRIXON_DEBUG")

    # Database
    database_url: str = Field(
        default=f"sqlite+aiosqlite:///{_BACKEND_ROOT / 'nirixon_dev.db'}",
        alias="DATABASE_URL",
    )

    # JWT
    jwt_secret: str = Field(
        default="dev-only-change-me-nirixon-jwt-secret-key-32b", alias="JWT_SECRET"
    )
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = Field(default=60 * 24, alias="JWT_EXPIRE_MINUTES")

    # CORS — comma-separated origins; never use "*" in production
    cors_origins: str = Field(
        default="http://localhost:3000,http://localhost:5173,http://localhost:5174,http://localhost:5175,http://127.0.0.1:3000,http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175",
        alias="CORS_ORIGINS",
    )

    # Session repository: "memory" (InMemorySessionRepo) | "redis" (RedisSessionRepo)
    session_repo_backend: str = Field(default="memory", alias="SESSION_REPO_BACKEND")

    # Redis connection URL (e.g., "redis://localhost:6379/0" or "redis://redis:6379/0")
    redis_url: str | None = Field(default=None, alias="REDIS_URL")
    session_redis_prefix: str = Field(
        default="nirixon:session:", alias="SESSION_REDIS_PREFIX"
    )
    session_ttl_seconds: int = Field(default=86400, alias="SESSION_TTL_SECONDS")

    # ML artifacts
    ml_artifacts_dir: str = Field(
        default=str(_BACKEND_ROOT / "ml" / "artifacts"),
        alias="ML_ARTIFACTS_DIR",
    )
    ml_artifacts_dir_b: str = Field(
        default=str(_BACKEND_ROOT / "ml" / "artifacts" / "module_b"),
        alias="ML_ARTIFACTS_DIR_B",
    )
    module_b_data_dir: str = Field(
        default=str(_BACKEND_ROOT / "data" / "module_b"),
        alias="MODULE_B_DATA_DIR",
    )
    module_b_artifact_dir: str = Field(
        default=str(_BACKEND_ROOT / "ml" / "artifacts" / "module_b_router"),
        alias="MODULE_B_ARTIFACT_DIR",
    )

    # Find Help facility reference data. A separate read-only SQLite built by
    # backend/scripts/find_help/import_reference_data.py; holds no patient data.
    find_help_db: str = Field(
        default=str(_BACKEND_ROOT / "data" / "find_help" / "reference.sqlite"),
        alias="NIRIXON_REFERENCE_DB",
    )

    # Rate limiting
    rate_limit_enabled: bool = Field(default=True, alias="RATE_LIMIT_ENABLED")
    rate_limit_requests: int = Field(default=60, alias="RATE_LIMIT_REQUESTS")
    rate_limit_window_seconds: int = Field(
        default=60, alias="RATE_LIMIT_WINDOW_SECONDS"
    )

    # Seed user for local/dev login (no registration flow yet)
    seed_user_email: str = Field(default="parent@example.com", alias="SEED_USER_EMAIL")
    seed_user_password: str = Field(default="changeme", alias="SEED_USER_PASSWORD")

    # Growth sync tracking (opt-in; can be disabled entirely by configuration)
    growth_sync_enabled: bool = Field(default=True, alias="GROWTH_SYNC_ENABLED")

    # --- Notifications: push, WhatsApp/SMS, IVR ---
    # Public origin used in reminder links (no trailing slash).
    public_app_url: str = Field(default="http://localhost:5173", alias="PUBLIC_APP_URL")
    # "outbox" logs deliveries only; "twilio" performs live sends.
    notification_provider: str = Field(default="outbox", alias="NOTIFICATION_PROVIDER")
    # VAPID keypair for Web Push. Generate with scripts/generate_vapid_keys.py.
    vapid_public_key: str = Field(default="", alias="VAPID_PUBLIC_KEY")
    vapid_private_key: str = Field(default="", alias="VAPID_PRIVATE_KEY")
    vapid_subject: str = Field(
        default="mailto:admin@nirixon.local", alias="VAPID_SUBJECT"
    )
    # Facility contact used when dispatching a referral handoff. Blank = the
    # referral is only marked sent (no external transmission).
    referral_handoff_phone: str = Field(default="", alias="REFERRAL_HANDOFF_PHONE")
    # Twilio (WhatsApp/SMS/voice). Leave blank to keep the outbox adapter.
    twilio_account_sid: str = Field(default="", alias="TWILIO_ACCOUNT_SID")
    twilio_auth_token: str = Field(default="", alias="TWILIO_AUTH_TOKEN")
    twilio_whatsapp_from: str = Field(default="", alias="TWILIO_WHATSAPP_FROM")
    twilio_sms_from: str = Field(default="", alias="TWILIO_SMS_FROM")
    twilio_voice_from: str = Field(default="", alias="TWILIO_VOICE_FROM")
    # Worker loop (single process; do not enable inside a multi-worker API).
    notification_worker_enabled: bool = Field(
        default=False, alias="NOTIFICATION_WORKER_ENABLED"
    )
    notification_sweep_seconds: int = Field(
        default=300, alias="NOTIFICATION_SWEEP_SECONDS"
    )
    notification_max_per_child_per_day: int = Field(
        default=1, alias="NOTIFICATION_MAX_PER_CHILD_PER_DAY"
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_database_url(cls, value: object) -> object:
        """Accept the URL shapes managed hosts hand out.

        Render/Railway/Neon/Supabase/Aiven give `postgres://` or `postgresql://`,
        and append libpq/pooler switches like `?sslmode=...`, `channel_binding`,
        or `pgbouncer=true`. SQLAlchemy's asyncpg dialect forwards URL query
        parameters as raw strings to `asyncpg.connect()`, which only accepts its
        own kwargs and strict `SSLMode` names (`disable`, `allow`, `prefer`,
        `require`, `verify-ca`, `verify-full`).
        """
        if not isinstance(value, str):
            return value
        url = value.strip()
        if (url.startswith('"') and url.endswith('"')) or (
            url.startswith("'") and url.endswith("'")
        ):
            url = url[1:-1].strip()

        for prefix in (
            "postgres://",
            "postgresql://",
            "postgresql+psycopg2://",
            "postgresql+psycopg://",
        ):
            if url.startswith(prefix):
                url = "postgresql+asyncpg://" + url[len(prefix) :]
                break

        if url.startswith("postgresql+asyncpg://"):
            import os
            from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

            parts = urlsplit(url)
            raw_params = parse_qsl(parts.query, keep_blank_values=True)

            ssl_val: str | None = None
            has_stmt_cache = False
            needs_pgbouncer_disable_cache = False
            filtered: list[tuple[str, str]] = []

            for k, v in raw_params:
                lower = k.strip().lower()
                clean_v = v.strip().strip('"').strip("'")
                if lower == "ssl":
                    ssl_val = _normalize_asyncpg_ssl(clean_v)
                elif lower == "sslmode":
                    if ssl_val is None:
                        ssl_val = _normalize_asyncpg_ssl(clean_v)
                elif lower == "pgbouncer":
                    if clean_v.lower() in {"true", "1", "yes", "on"}:
                        needs_pgbouncer_disable_cache = True
                elif lower in _ASYNCPG_ALLOWED_QUERY_KEYS:
                    if lower == "prepared_statement_cache_size":
                        has_stmt_cache = True
                    filtered.append((lower, clean_v))

            if ssl_val is None:
                env_ssl = os.getenv("PGSSLMODE")
                if env_ssl is not None:
                    ssl_val = _normalize_asyncpg_ssl(env_ssl)

            if ssl_val is not None:
                filtered.insert(0, ("ssl", ssl_val))
            if needs_pgbouncer_disable_cache and not has_stmt_cache:
                filtered.append(("prepared_statement_cache_size", "0"))

            path = parts.path.rstrip('"').rstrip("'")
            url = urlunsplit(
                (
                    parts.scheme,
                    parts.netloc,
                    path,
                    urlencode(filtered),
                    parts.fragment,
                )
            )
        return url

    @property
    def module_b_bank_path(self) -> Path:
        return Path(self.module_b_data_dir) / "question_bank_b.csv"

    @property
    def module_b_acts_path(self) -> Path:
        return Path(self.module_b_data_dir) / "activities_b.csv"

    @property
    def module_b_router_path(self) -> Path:
        return Path(self.module_b_artifact_dir) / "router_b.joblib"


@lru_cache
def get_settings() -> Settings:
    return Settings()
