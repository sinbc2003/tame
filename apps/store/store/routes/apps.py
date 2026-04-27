from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Header, Response
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import select, desc

from ..db import get_db
from ..models import App, AppDownloadDaily, AppVersion
from ..schemas import AppDetail, ReportRequest
from ..storage import package_path

router = APIRouter(prefix="/apps", tags=["apps"])


@router.get("/{app_id}", response_model=AppDetail)
def get_app_detail(app_id: str, db: Session = Depends(get_db)):
    app = db.get(App, app_id)
    if not app or app.status != "active":
        raise HTTPException(404, f"app not found: {app_id}")
    ver = db.execute(
        select(AppVersion).where(AppVersion.app_id == app.id, AppVersion.version == app.current_version)
    ).scalar_one_or_none()
    if not ver:
        raise HTTPException(404, "current version missing")

    m = ver.manifest if isinstance(ver.manifest, dict) else {}
    versions = [
        v.version
        for v in db.execute(
            select(AppVersion).where(AppVersion.app_id == app.id).order_by(desc(AppVersion.published_at))
        ).scalars()
    ]
    return AppDetail(
        id=app.id,
        name=m.get("name", app.id),
        short_description=m.get("shortDescription"),
        description=m.get("description"),
        icon=m.get("icon", "icon.png"),
        screenshots=m.get("screenshots", []),
        version=ver.version,
        tier=app.tier,
        category=app.category,
        author=m.get("author", {"name": "?"}),
        permissions=m.get("permissions", []),
        allowed_hosts=m.get("allowedHosts", []),
        binaries=m.get("binaries", []),
        updated_at=app.updated_at,
        versions=versions,
    )


@router.get("/{app_id}/versions")
def list_versions(app_id: str, db: Session = Depends(get_db)):
    app = db.get(App, app_id)
    if not app:
        raise HTTPException(404)
    rows = db.execute(
        select(AppVersion)
        .where(AppVersion.app_id == app.id)
        .order_by(desc(AppVersion.published_at))
    ).scalars().all()
    return [
        {
            "version": v.version,
            "publishedAt": v.published_at.isoformat() if v.published_at else None,
            "isPrerelease": v.is_prerelease,
            "size": v.size_bytes,
            "sha256": v.package_sha256,
        }
        for v in rows
    ]


@router.get("/{app_id}/versions/{version}/download")
def download_version(
    app_id: str,
    version: str,
    user_agent: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> Response:
    ver = db.execute(
        select(AppVersion).where(AppVersion.app_id == app_id, AppVersion.version == version)
    ).scalar_one_or_none()
    if not ver:
        raise HTTPException(404, "version not found")

    p = package_path(app_id, version)
    if not p.exists():
        raise HTTPException(410, "package missing on storage")

    # 다운로드 일별 카운트 (UPSERT 단순 구현)
    today = date.today().isoformat()
    platform = _detect_platform(user_agent)
    row = db.get(AppDownloadDaily, (app_id, version, today, platform))
    if row:
        row.count += 1
    else:
        db.add(AppDownloadDaily(
            app_id=app_id, version=version, date=today, platform=platform, count=1,
        ))
    db.commit()

    headers = {
        "X-Tame-Sha256": ver.package_sha256,
        "X-Tame-Signature": ver.signature,
        "Cache-Control": "public, max-age=3600, immutable",
    }
    return FileResponse(
        path=str(p),
        media_type="application/zip",
        filename=f"{app_id}@{version}.eduapp",
        headers=headers,
    )


def _detect_platform(ua: str | None) -> str:
    if not ua:
        return "unknown"
    u = ua.lower()
    if "windows" in u: return "win"
    if "mac" in u or "darwin" in u: return "mac"
    if "linux" in u: return "linux"
    return "other"


@router.post("/{app_id}/report")
def report_app(app_id: str, body: ReportRequest, db: Session = Depends(get_db)):
    from ..models import AppReport

    app = db.get(App, app_id)
    if not app:
        raise HTTPException(404)
    rep = AppReport(app_id=app_id, reason=body.reason, detail=body.detail)
    db.add(rep)
    db.commit()
    return {"ok": True, "reportId": rep.id}
