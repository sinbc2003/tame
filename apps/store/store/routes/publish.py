"""개발자 .eduapp 업로드 — 정적 검증 게이트 + Ed25519 서명 + 스토리지 기록."""
import hashlib
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from sqlalchemy.orm import Session
from sqlalchemy import select, desc

from ..db import get_db
from ..deps import hash_token
from ..models import App, AppValidation, AppVersion, Developer
from ..schemas import PublishResponse, ValidationCheck
from ..config import settings
from ..sign import sign_sha256
from ..storage import save_package, public_url
from ..validate import validate_package

router = APIRouter(prefix="/apps", tags=["publish"])


def _resolve_developer(db: Session, x_dev_token: str | None) -> Developer:
    if not x_dev_token:
        if not settings.DEV_MODE:
            raise HTTPException(401, "X-Dev-Token 헤더 필요")
        x_dev_token = "dev-local-token"
    th = hash_token(x_dev_token)
    dev = db.execute(select(Developer).where(Developer.api_token_hash == th)).scalar_one_or_none()
    if dev:
        return dev
    if settings.DEV_MODE:
        # token마다 고유 dev account (테스트·로컬에서 여러 토큰 사용 가능)
        dev = Developer(
            email=f"dev+{th[:12]}@local",
            display_name=f"Local Developer {th[:8]}",
            api_token_hash=th,
            verified=True,
        )
        db.add(dev)
        db.commit()
        db.refresh(dev)
        return dev
    raise HTTPException(401, "유효하지 않은 토큰")


def _checks_to_models(checks: list[dict]) -> list[ValidationCheck]:
    return [
        ValidationCheck(name=c["name"], **{"pass": c["pass"]}, warnings=c.get("warnings", []))
        for c in checks
    ]


def _build_response(
    *,
    status_str: str,
    checks: list[dict],
    published_at: datetime | None = None,
    download_url: str | None = None,
    errors: list[str] | None = None,
) -> PublishResponse:
    return PublishResponse(
        status=status_str,
        checks=_checks_to_models(checks),
        published_at=published_at,
        download_url=download_url,
        errors=errors or [],
    )


def _commit_version(
    db: Session,
    app: App,
    *,
    manifest: dict,
    package_bytes: bytes,
    sha256_hex: str,
    signature: str,
    release_notes: str,
    checks: list[dict],
) -> AppVersion:
    version = manifest["version"]
    save_package(app.id, version, package_bytes)
    url = public_url(app.id, version)
    now = datetime.now(timezone.utc)

    ver = AppVersion(
        app_id=app.id,
        version=version,
        manifest=manifest,
        package_url=url,
        package_sha256=sha256_hex,
        signature=signature,
        size_bytes=len(package_bytes),
        release_notes=release_notes or None,
        is_prerelease="-" in version,
        published_at=now,
    )
    db.add(ver)

    db.add(AppValidation(
        app_id=app.id,
        version=version,
        checks={"checks": checks},
        passed=True,
        validated_at=now,
    ))

    app.current_version = version
    app.updated_at = now
    db.commit()
    db.refresh(ver)
    return ver


@router.post("", response_model=PublishResponse)
async def register_app(
    package: UploadFile = File(...),
    release_notes: str = Form(""),
    x_dev_token: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    """신규 앱 ID 등록 + 첫 버전 업로드."""
    dev = _resolve_developer(db, x_dev_token)
    data = await package.read()

    passed, checks, manifest = validate_package(data)
    if not passed or manifest is None:
        return _build_response(status_str="rejected", checks=checks)

    app_id = manifest["id"]
    existing = db.get(App, app_id)
    if existing:
        raise HTTPException(409, f"이미 등록된 ID: {app_id}. 새 버전은 PUT /apps/{{id}}/versions 사용")

    sha256_hex = hashlib.sha256(data).hexdigest()
    signature = sign_sha256(sha256_hex)

    app = App(
        id=app_id,
        owner_dev_id=dev.id,
        current_version=manifest["version"],
        category=manifest["category"],
        tier=manifest["tier"],
        status="active",
    )
    db.add(app)
    db.flush()

    ver = _commit_version(
        db, app,
        manifest=manifest, package_bytes=data,
        sha256_hex=sha256_hex, signature=signature,
        release_notes=release_notes, checks=checks,
    )

    return _build_response(
        status_str="approved",
        checks=checks,
        published_at=ver.published_at,
        download_url=ver.package_url,
    )


@router.put("/{app_id}/versions", response_model=PublishResponse)
async def upload_version(
    app_id: str,
    package: UploadFile = File(...),
    release_notes: str = Form(""),
    x_dev_token: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    """기존 앱의 신규 버전 업로드."""
    dev = _resolve_developer(db, x_dev_token)
    app = db.get(App, app_id)
    if not app:
        raise HTTPException(404, f"앱 없음: {app_id}")
    if app.owner_dev_id != dev.id:
        raise HTTPException(403, "소유 개발자만 새 버전 업로드 가능")
    if app.status == "revoked":
        raise HTTPException(410, "회수된 앱은 업로드 불가")

    data = await package.read()
    prev = app.current_version
    passed, checks, manifest = validate_package(data, expected_id=app_id, previous_version=prev)
    if not passed or manifest is None:
        return _build_response(status_str="rejected", checks=checks)

    # 동일 버전 중복 업로드 차단
    dup = db.execute(
        select(AppVersion).where(AppVersion.app_id == app_id, AppVersion.version == manifest["version"])
    ).scalar_one_or_none()
    if dup:
        raise HTTPException(409, f"버전 중복: {manifest['version']}")

    sha256_hex = hashlib.sha256(data).hexdigest()
    signature = sign_sha256(sha256_hex)

    ver = _commit_version(
        db, app,
        manifest=manifest, package_bytes=data,
        sha256_hex=sha256_hex, signature=signature,
        release_notes=release_notes, checks=checks,
    )

    return _build_response(
        status_str="approved",
        checks=checks,
        published_at=ver.published_at,
        download_url=ver.package_url,
    )


@router.get("/_meta/public-key")
def get_public_key():
    """Shell이 패키지 서명 검증에 사용할 Ed25519 공개키 (base64)."""
    from ..sign import public_key_b64
    return {"alg": "Ed25519", "publicKey": public_key_b64()}
