from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path


DEFAULT_SQLITE_PATH = (Path(__file__).resolve().parent.parent / ".dist" / "data" / "voice_book_store.db").resolve()


class Settings(BaseSettings):
    app_name: str = "Voice Enabled Book Store API"
    app_host: str = "127.0.0.1"
    app_port: int = 8000
    database_url: str = f"sqlite:///{DEFAULT_SQLITE_PATH.as_posix()}"

    mysql_host: str = "localhost"
    mysql_port: int = 3306
    mysql_user: str = "root"
    mysql_password: str = "Maranatha#1"
    mysql_db: str = "voice_book_store"

    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str | None = None

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False)


settings = Settings()
