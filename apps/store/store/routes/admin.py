"""운영자 (admin) 워크플로우 — 신고 조회/처리, 앱 회수/복구.

인증: X-Admin-Token 헤더. 운영 시 JWT + 다중 admin로 교체. P3-4 스코프는 단일 토큰.
"""
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy import select, desc, func
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import App, AppReport

router = APIRouter(prefix="/admin", tags=["admin"])


def require_admin(x_admin_token: str | None = Header(default=None)) -> None:
    if not x_admin_token or x_admin_token != settings.ADMIN_TOKEN:
        raise HTTPException(401, "운영자 토큰 필요")


class ReportItem(BaseModel):
    id: int
    app_id: str
    reason: str
    detail: str | None
    created_at: datetime
    resolved_at: datetime | None


class ReportList(BaseModel):
    items: list[ReportItem]
    total: int
    pending: int


class AppStatusUpdate(BaseModel):
    status: Literal["active", "revoked", "hidden"]
    note: str | None = None


@router.get("/reports", response_model=ReportList, dependencies=[Depends(require_admin)])
def list_reports(
    only_pending: bool = True,
    page: int = 1,
    page_size: int = 50,
    db: Session = Depends(get_db),
) -> ReportList:
    base = select(AppReport)
    if only_pending:
        base = base.where(AppReport.resolved_at.is_(None))
    total = db.execute(select(func.count()).select_from(base.subquery())).scalar() or 0
    pending = db.execute(
        select(func.count()).select_from(
            select(AppReport).where(AppReport.resolved_at.is_(None)).subquery()
        )
    ).scalar() or 0

    rows = db.execute(
        base.order_by(desc(AppReport.created_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).scalars().all()

    items = [
        ReportItem(
            id=r.id,
            app_id=r.app_id,
            reason=r.reason,
            detail=r.detail,
            created_at=r.created_at,
            resolved_at=r.resolved_at,
        )
        for r in rows
    ]
    return ReportList(items=items, total=total, pending=pending)


@router.post("/reports/{report_id}/resolve", dependencies=[Depends(require_admin)])
def resolve_report(report_id: int, db: Session = Depends(get_db)):
    rep = db.get(AppReport, report_id)
    if not rep:
        raise HTTPException(404, "신고 없음")
    if rep.resolved_at:
        return {"ok": True, "alreadyResolved": True}
    rep.resolved_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True}


@router.post("/apps/{app_id}/status", dependencies=[Depends(require_admin)])
def set_app_status(
    app_id: str,
    body: AppStatusUpdate,
    db: Session = Depends(get_db),
):
    """앱 상태 전환 — active/revoked/hidden.

    회수(revoked) 시 update check에서 자동으로 클라이언트에 통보된다 (updates.py 참조).
    """
    app = db.get(App, app_id)
    if not app:
        raise HTTPException(404, f"앱 없음: {app_id}")
    prev = app.status
    app.status = body.status
    app.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {
        "ok": True,
        "id": app_id,
        "previousStatus": prev,
        "newStatus": body.status,
        "note": body.note,
    }


@router.get("/apps/{app_id}/reports", response_model=ReportList, dependencies=[Depends(require_admin)])
def list_app_reports(
    app_id: str,
    page: int = 1,
    page_size: int = 50,
    db: Session = Depends(get_db),
) -> ReportList:
    """특정 앱의 신고 이력 — 회수 결정 근거 자료."""
    if not db.get(App, app_id):
        raise HTTPException(404, f"앱 없음: {app_id}")

    base = select(AppReport).where(AppReport.app_id == app_id)
    total = db.execute(select(func.count()).select_from(base.subquery())).scalar() or 0
    pending = db.execute(
        select(func.count()).select_from(
            base.where(AppReport.resolved_at.is_(None)).subquery()
        )
    ).scalar() or 0

    rows = db.execute(
        base.order_by(desc(AppReport.created_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).scalars().all()

    items = [
        ReportItem(
            id=r.id,
            app_id=r.app_id,
            reason=r.reason,
            detail=r.detail,
            created_at=r.created_at,
            resolved_at=r.resolved_at,
        )
        for r in rows
    ]
    return ReportList(items=items, total=total, pending=pending)
