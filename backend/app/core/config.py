"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Typed application settings sourced from .env or environment."""

    APP_NAME: str = "STACKSPLIT – Municipal Water-Tanker Booking Portal"
    APP_ENV: str = "development"
    DEBUG: bool = True

    DATABASE_URL: str = (
        "postgresql+psycopg://stacksplit:stacksplit_dev_pass@127.0.0.1:5434/stacksplit_db"
    )
    TEST_DATABASE_URL: str = (
        "postgresql+psycopg://stacksplit:stacksplit_dev_pass@127.0.0.1:5434/stacksplit_test_db"
    )

    JWT_SECRET_KEY: str = "dev-only-override-via-env-file"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 480

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    SMS_PROVIDER_MODE: str = "MOCK"

    SEED_ADMIN_USERNAME: str = "admin"
    SEED_ADMIN_PASSWORD: str = "Admin@StackSplit2026"
    SEED_ADMIN_EMAIL: str = "admin@stacksplit.municipal.gov.in"
    SEED_OPERATOR_USERNAME: str = "operator"
    SEED_OPERATOR_PASSWORD: str = "Operator@StackSplit2026"
    SEED_OPERATOR_EMAIL: str = "operator@stacksplit.municipal.gov.in"

    @model_validator(mode="after")
    def validate_production_secret(self) -> "Settings":
        if self.APP_ENV.lower() == "production" and (
            self.JWT_SECRET_KEY == "dev-only-override-via-env-file"
            or len(self.JWT_SECRET_KEY) < 32
        ):
            raise ValueError(
                "In production, JWT_SECRET_KEY must be set via environment to a strong >=32-character secret."
            )
        return self

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
