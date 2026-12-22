from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

# Project root: .../exoplanet-hunter
PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    app_name: str = "Exoplanet Hunter API"
    app_version: str = "0.2.0"
    environment: str = "development"
    debug: bool = True
    api_prefix: str = "/api"

    cors_origins: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
    ]

    database_url: str = (
        "postgresql+psycopg2://postgres:postgres@localhost:5432/exoplanet_hunter"
    )

    # NASA Exoplanet Archive TAP & MAST settings
    nasa_tap_url: str = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync"
    nasa_request_timeout: int = 30
    cache_dir: str = str(PROJECT_ROOT / "datasets" / "cache")
    fits_cache_dir: str = str(PROJECT_ROOT / "datasets" / "fits_cache")
    catalog_cache_ttl_seconds: int = 3600

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()


settings = get_settings()
