from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import select, desc, func, or_

from ..db import get_db
from ..models import App, AppVersion, AppDownloadDaily, AppRating
from ..schemas import AppCard, AppCardList

router = APIRouter(prefix="/apps", tags=["catalog"])


@router.get("", response_model=AppCardList)
def list_apps(
    q: str | None = Query(default=None, description="검색어"),
    category: str | None = None,
    tier: int | None = Query(default=None, ge=1, le=2),
    subject: str | None = None,
    sort: str = Query(default="popular", pattern="^(popular|recent|name)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100, alias="pageSize"),
    db: Session = Depends(get_db),
) -> AppCardList:
    stmt = select(App).where(App.status == "active")

    if category:
        stmt = stmt.where(App.category == category)
    if tier is not None:
        stmt = stmt.where(App.tier == tier)
    # subject·q는 manifest JSON 안 — 단순 LIKE 검색 (운영 시 인덱스/검색엔진 필요)
    if q:
        stmt = stmt.where(or_(App.id.ilike(f"%{q}%"), App.id.ilike(f"%{q.lower()}%")))

    total = db.execute(select(func.count()).select_from(stmt.subquery())).scalar() or 0

    if sort == "recent":
        stmt = stmt.order_by(desc(App.updated_at))
    elif sort == "name":
        stmt = stmt.order_by(App.id)
    else:
        # popular: 다운로드 합계 기준 (대용량은 머터리얼라이즈드 뷰 권장)
        stmt = stmt.order_by(desc(App.updated_at))

    stmt = stmt.offset((page - 1) * page_size).limit(page_size)
    apps = db.execute(stmt).scalars().all()

    items: list[AppCard] = []
    for app in apps:
        ver = db.execute(
            select(AppVersion).where(
                AppVersion.app_id == app.id, AppVersion.version == app.current_version
            )
        ).scalar_one_or_none()
        if not ver:
            continue
        m = ver.manifest if isinstance(ver.manifest, dict) else {}
        items.append(
            AppCard(
                id=app.id,
                name=m.get("name", app.id),
                short_description=m.get("shortDescription"),
                icon=m.get("icon", "icon.png"),
                version=ver.version,
                tier=app.tier,
                category=app.category,
                author=m.get("author", {"name": "?"}),
                downloads=_total_downloads(db, app.id),
                rating=_avg_rating(db, app.id),
                rating_count=_rating_count(db, app.id),
                updated_at=app.updated_at,
                size=ver.size_bytes,
            )
        )

    return AppCardList(items=items, total=total, page=page)


def _total_downloads(db: Session, app_id: str) -> int:
    return (
        db.execute(
            select(func.coalesce(func.sum(AppDownloadDaily.count), 0)).where(
                AppDownloadDaily.app_id == app_id
            )
        ).scalar()
        or 0
    )


def _avg_rating(db: Session, app_id: str) -> float | None:
    avg = db.execute(
        select(func.avg(AppRating.rating)).where(AppRating.app_id == app_id)
    ).scalar()
    return float(avg) if avg is not None else None


def _rating_count(db: Session, app_id: str) -> int:
    return (
        db.execute(
            select(func.count()).where(AppRating.app_id == app_id)
        ).scalar()
        or 0
    )
