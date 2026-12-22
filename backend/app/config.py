from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All configuration comes from environment variables (see /.env.example). Nothing secret has a default."""
    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    environment: str = "development"  # development | production
    database_url: str = "postgresql://postgres:postgres@127.0.0.1:54329/mitram"
    public_url: str = "http://localhost:5173"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    session_days: int = 14
    simulation_enabled: bool = True
    stun_urls: str = "stun:stun.l.google.com:19302"
    turn_url: str = ""
    turn_username: str = ""
    turn_password: str = ""
    libretranslate_url: str = ""
    libretranslate_api_key: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    mail_from: str = "MITRAM Care Connect <no-reply@localhost>"
    medicine_grace_minutes: int = 45
    timezone: str = "Asia/Kolkata"

    @property
    def is_dev(self) -> bool:
        return self.environment == "development"

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in [self.public_url, *self.allowed_origins.split(",")] if o.strip()]

    @property
    def sqlalchemy_url(self) -> str:
        u = self.database_url
        for p in ("postgresql://", "postgres://"):
            if u.startswith(p):
                return "postgresql+psycopg://" + u[len(p):]
        return u


settings = Settings()
