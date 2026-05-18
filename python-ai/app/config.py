from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # App
    app_name: str = "AI Gym Pro - Pose Analysis Service"
    app_version: str = "1.0.0"
    debug: bool = False
    # Optional base path when running behind a reverse proxy (e.g. ingress routing /ai -> this service)
    # Example: "/ai"
    base_path: str = ""

    @field_validator("base_path", mode="before")
    @classmethod
    def normalize_base_path(cls, v):
        if v is None:
            return ""
        s = str(v).strip()
        if not s:
            return ""
        if not s.startswith("/"):
            s = "/" + s
        return s.rstrip("/")

    # Server
    host: str = "0.0.0.0"
    port: int = 8000

    # CORS
    cors_origins: str | list[str] = "http://localhost:3000,http://localhost:8080"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            return [origin.strip() for origin in v.split(",")]
        return v

    # Pose Estimation
    # Only MediaPipe backend is implemented in this repo at the moment.
    pose_backend: Literal["mediapipe"] = "mediapipe"
    pose_model_complexity: int = Field(default=1, ge=0, le=2)
    pose_min_detection_confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    pose_min_tracking_confidence: float = Field(default=0.5, ge=0.0, le=1.0)

    # Smoothing
    smoothing_enabled: bool = True
    smoothing_min_cutoff: float = 1.0
    smoothing_beta: float = 0.007
    smoothing_d_cutoff: float = 1.0

    # Session
    session_timeout_seconds: int = 300
    max_concurrent_sessions: int = 100

    # Analysis
    target_fps: int = 30
    frame_skip: int = 1

    # Spring Boot Backend
    backend_url: str = "http://localhost:8080"
    backend_api_key: str = ""

    # Optional API-key protection for this service (HTTP + WebSocket).
    # If empty, auth is disabled.
    api_key: str = ""

    # WebSocket / ingest limits (basic DoS protection)
    max_ws_message_bytes: int = Field(default=2_000_000, ge=1_000)  # ~2MB


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
