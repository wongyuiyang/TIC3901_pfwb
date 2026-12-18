from pathlib import Path
from urllib.parse import quote_plus

from pydantic_settings import BaseSettings, SettingsConfigDict

# core/config.py -> core -> backend -> repo root
ENV_PATH = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    app_name: str = "iSave Backend"
    debug: bool = False

    db_user: str
    db_password: str
    db_host: str
    db_port: int = 3306
    db_name: str

    secret_key: str = "changeme"

    model_config = SettingsConfigDict(env_file=ENV_PATH, extra="ignore")

    @property
    def database_url(self) -> str:
        return (
            f"mysql+pymysql://{quote_plus(self.db_user)}:{quote_plus(self.db_password)}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )


settings = Settings()
