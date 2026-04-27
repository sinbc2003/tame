from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from sqlalchemy import select, desc

from ..db import get_db
from ..models import App, AppVersion
from ..schemas import AppDetail, ReportRequest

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
def download_version(app_id: str, version: str, db: Session = Depends(get_db)) -> Response:
    ver = db.execute(
        select(AppVersion).where(AppVersion.app_id == app_id, AppVersion.version == version)
    ).scalar_one_or_none()
    if not ver:
        raise HTTPException(404, "version not found")

    headers = {
        "X-Tame-Sha256": ver.package_sha256,
        "X-Tame-Signature": ver.signature,
    }
    # 운영 시 CDN URL로 redirect. 개발에서는 로컬 파일 직접 서빙.
    return RedirectResponse(url=ver.package_url, status_code=302, headers=headers)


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
