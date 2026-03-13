from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Adaptive Learning API"
    database_url: str = Field(
        default_factory=lambda: f"sqlite:///{Path(__file__).resolve().parent.parent / 'app.db'}"
    )
    clustering_seed: int = 42
    enable_debug_routes: bool = False
    dataset_type: str | None = Field(default=None, description="Name of built-in dataset adapter to use")
    dataset_path: str | None = Field(default=None, description="Filesystem path to external dataset file")
    dataset_sample_limit: int = Field(
        default=5000,
        ge=1,
        description="Maximum number of interaction rows to ingest from external dataset",
    )

    class Config:
        env_prefix = "AI_TUTOR_"
        case_sensitive = False


@lru_cache()
def get_settings() -> Settings:
    return Settings()
