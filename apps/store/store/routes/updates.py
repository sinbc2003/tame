from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import select

from ..db import get_db
from ..models import App, AppVersion
from ..schemas import (
    UpdateCheckRequest,
    UpdateCheckResponse,
    AppUpdateInfo,
)

router = APIRouter(prefix="/updates", tags=["updates"])


def _semver_gt(a: str, b: str) -> bool:
    """간이 semver 비교 (major.minor.patch[-prerelease])."""
    def parse(s: str):
        core, _, _pre = s.partition("-")
        return tuple(int(x) for x in core.split(".") if x.isdigit())
    return parse(a) > parse(b)


@router.post("/check", response_model=UpdateCheckResponse)
def check_updates(req: UpdateCheckRequest, db: Session = Depends(get_db)) -> UpdateCheckResponse:
    app_updates: list[AppUpdateInfo] = []
    revoked: list[str] = []

    for item in req.installed:
        app = db.get(App, item.id)
        if not app:
            continue
        if app.status == "revoked":
            revoked.append(app.id)
            continue
        if not _semver_gt(app.current_version, item.version):
            continue
        ver = db.execute(
            select(AppVersion).where(
                AppVersion.app_id == app.id, AppVersion.version == app.current_version
            )
        ).scalar_one_or_none()
        if not ver:
            continue
        is_major = ver.version.split(".")[0] != item.version.split(".")[0]
        app_updates.append(
            AppUpdateInfo(
                id=app.id,
                **{
                    "from": item.version,
                    "to": ver.version,
                    "isMajor": is_major,
                    "downloadUrl": ver.package_url,
                },
                changelog=ver.release_notes,
                sha256=ver.package_sha256,
                signature=ver.signature,
            )
        )

    return UpdateCheckResponse(appUpdates=app_updates, revoked=revoked, shellUpdate=None)
