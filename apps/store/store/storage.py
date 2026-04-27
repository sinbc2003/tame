"""파일 스토리지 — 로컬 파일시스템.

운영 시 S3/Cloudflare R2로 추상화 교체. 인터페이스만 유지하면 라우터 수정 불필요.
"""
from pathlib import Path

from .config import settings


def package_path(app_id: str, version: str) -> Path:
    return settings.STORAGE_DIR / app_id / version / "package.eduapp"


def public_url(app_id: str, version: str) -> str:
    """다운로드 라우터가 직접 서빙하므로 내부 path를 반환.

    운영 시 CDN URL 또는 presigned URL로 교체.
    """
    return f"/store/v1/apps/{app_id}/versions/{version}/download"


def save_package(app_id: str, version: str, data: bytes) -> Path:
    p = package_path(app_id, version)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data)
    return p


def package_exists(app_id: str, version: str) -> bool:
    return package_path(app_id, version).exists()
