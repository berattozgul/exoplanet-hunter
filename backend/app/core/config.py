from functools import lru_cache
from pathlib import Path
from typing import List, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict

# Project root: .../exoplanet-hunter
PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file.

    Note: The application runs fully on file-based storage (FITS/Parquet/CSV/JSON)
    and requires no database server to operate.
    """

    app_name: str = "Exoplanet Hunter API"
    app_version: str = "0.4.0"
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

    # Optional future database URL (not required or connected in Phase 7 file-based mode)
    database_url: Optional[str] = None

    # NASA Exoplanet Archive TAP & MAST settings
    nasa_tap_url: str = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync"
    nasa_request_timeout: int = 30
    catalog_cache_ttl_seconds: int = 3600

    # Configurable file-based storage directories
    datasets_raw_dir: str = str(PROJECT_ROOT / "datasets" / "raw")
    fits_cache_dir: str = str(PROJECT_ROOT / "datasets" / "raw" / "fits")
    datasets_processed_dir: str = str(PROJECT_ROOT / "datasets" / "processed")
    datasets_samples_dir: str = str(PROJECT_ROOT / "datasets" / "samples")
    cache_dir: str = str(PROJECT_ROOT / "datasets" / "cache")
    reports_analyses_dir: str = str(PROJECT_ROOT / "reports" / "analyses")
    reports_exports_dir: str = str(PROJECT_ROOT / "reports" / "exports")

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
