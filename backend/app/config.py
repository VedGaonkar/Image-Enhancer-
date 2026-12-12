from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_prefix="RESOLVE_",
        extra="ignore",
    )

    app_name: str = "RESOLVE"
    api_prefix: str = "/api"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"

    # Paths
    models_dir: Path = BASE_DIR / "models"
    temp_dir: Path = BASE_DIR / "temp"

    # Security & Limits
    max_upload_mb: int = 40
    max_input_pixels: int = 32_000_000  # 32 MP input safety cap
    max_output_pixels: int = 64_000_000  # 64 MP output safety cap
    max_output_dimension: int = 12288
    temp_ttl_seconds: int = 3600  # 1 hour automatic temp cleanup
    cleanup_interval_seconds: int = 300

    # Inference
    device_preference: Literal["auto", "cuda", "cpu"] = "auto"
    tile_size: int = 0  # 0 = auto-tune by VRAM/CPU
    tile_pad: int = 32
    use_fp16: bool = True
    auto_download_models: bool = True
    max_concurrent_jobs: int = 1  # Sequential GPU safety for 6GB VRAM


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    settings = Settings()
    settings.models_dir.mkdir(parents=True, exist_ok=True)
    settings.temp_dir.mkdir(parents=True, exist_ok=True)
    return settings
