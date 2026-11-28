"""Application configuration via environment variables."""
from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_ENV: str = "development"
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    # Default to SQLite for local dev — override with PostgreSQL URL in .env for production
    DATABASE_URL: str = "sqlite:///./examsprint.db"
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    UPLOAD_DIR: str = "./storage/uploads"
    GENERATED_DIR: str = "./storage/generated"
    MAX_UPLOAD_MB: int = 25
    FRONTEND_ORIGIN: str = "http://localhost:5500"
    MOCK_MODE: bool = False

    @property
    def upload_path(self) -> Path:
        p = Path(self.UPLOAD_DIR)
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def generated_path(self) -> Path:
        p = Path(self.GENERATED_DIR)
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def use_mock(self) -> bool:
        return self.MOCK_MODE or not self.GROQ_API_KEY


settings = Settings()

