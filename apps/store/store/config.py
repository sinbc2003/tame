import os
from pathlib import Path


class Settings:
    """환경 변수 기반 설정."""

    DATABASE_URL: str = os.getenv("STORE_DATABASE_URL", "sqlite:///./store.db")
    STORAGE_DIR: Path = Path(os.getenv("STORE_STORAGE_DIR", "./storage/eduapps")).resolve()
    SIGNING_KEY_FILE: Path = Path(os.getenv("STORE_SIGNING_KEY", "./storage/master.key")).resolve()

    MAX_PACKAGE_SIZE: int = 50 * 1024 * 1024     # 50MB
    MAX_UNZIPPED_SIZE: int = 200 * 1024 * 1024
    MAX_FILES: int = 5000

    # 운영 정책 (§7.5)
    REVIEW_QUEUE_DOWNLOAD_THRESHOLD: int = 1000
    REPORT_SLA_HOURS: int = 24

    DEV_MODE: bool = os.getenv("STORE_DEV", "1") == "1"

    # 운영자 토큰 (단일 마스터 — 운영 시 다중 운영자 + JWT 기반으로 교체)
    ADMIN_TOKEN: str = os.getenv("STORE_ADMIN_TOKEN", "admin-local-token")


settings = Settings()
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
