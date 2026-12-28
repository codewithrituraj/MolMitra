"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings for the Molmitra API."""

    app_name: str = "Molmitra API"
    app_env: str = "development"
    app_version: str = "0.2.0"
    cors_origins: str = "http://localhost:3000"
    enable_scheduler: bool = True

    # Supabase configuration (service role key and JWT secret stay server-side only)
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""
    admin_user_ids: str = ""

    # Phase 6 Notification channels (all stay server-side only)
    frontend_url: str = "http://localhost:3000"
    resend_api_key: str = ""
    resend_from_email: str = "Molmitra <alerts@molmitra.in>"
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:alerts@molmitra.in"
    telegram_bot_token: str = ""
    telegram_bot_username: str = "MolmitraAlertsBot"

    # Phase 7 Price Intelligence & Ask Molmitra (Gemini stays backend-only)
    deal_great_below_avg_pct: float = 8.0
    deal_good_below_avg_pct: float = 2.5
    deal_expensive_above_avg_pct: float = 4.0
    min_history_days_for_verdict: int = 14
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    ask_molmitra_rate_limit_per_minute: int = 10

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def admin_user_id_set(self) -> set[str]:
        """Return comma-separated admin user IDs as a set."""
        return {uid.strip() for uid in self.admin_user_ids.split(",") if uid.strip()}

    @property
    def cors_origin_list(self) -> list[str]:
        """Return comma-separated CORS origins as a cleaned list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def supabase_jwks_url(self) -> str:
        """Return the Supabase JWKS endpoint URL when SUPABASE_URL is set."""
        base = self.supabase_url.rstrip("/")
        return f"{base}/auth/v1/.well-known/jwks.json" if base else ""


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
