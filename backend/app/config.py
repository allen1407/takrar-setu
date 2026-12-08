from __future__ import annotations

import os
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    # Locally only backend/.env is read (never the shell). On Vercel the project's environment variables are used.
    model_config = SettingsConfigDict(env_file=os.environ.get("MG_ENV_FILE") or BASE_DIR / ".env", extra="ignore")

    @classmethod
    def settings_customise_sources(cls, settings_cls, init_settings, env_settings, dotenv_settings, file_secret_settings):
        return (init_settings, env_settings, dotenv_settings) if os.environ.get("VERCEL") else (init_settings, dotenv_settings)

    sarvam_api_key: str = ""
    sarvam_base_url: str = "https://api.sarvam.ai"
    sarvam_stt_model: str = "saaras:v4"
    sarvam_tts_model: str = "bulbul:v3"
    sarvam_tts_speaker: str = "priya"
    sarvam_timeout_seconds: int = 60
    openrouter_api_key: str = ""
    openrouter_models: str = "nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-31b-it:free"
    openrouter_timeout_seconds: int = 45
    database_url: str = f"sqlite:///{BASE_DIR / 'data' / 'grievances.db'}"
    data_dir: str = str(BASE_DIR / "data")
    officer_key: str = ""
    cors_origins: str = "http://localhost:5173"
    max_audio_seconds: int = 90
    min_audio_seconds: int = 3

    @property
    def cors_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def model_list(self) -> List[str]:
        return [m.strip() for m in self.openrouter_models.split(",") if m.strip()]


settings = Settings()
