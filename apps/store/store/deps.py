"""FastAPI 공통 의존성 — 개발자 토큰 인증.

P3 단계는 단순 SHA-256 prefix 기반 토큰. 운영은 OAuth 또는 admin 발급 + JWT로 교체.
"""
import hashlib

from fastapi import Header, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select

from .config import settings
from .db import get_db
from .models import Developer


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


async def require_developer(
    x_dev_token: str | None = Header(default=None),
    db: Session | None = None,
) -> Developer:
    if not x_dev_token:
        # 개발 모드에서는 자동 dev account 생성 — 운영 모드에선 401.
        if not settings.DEV_MODE:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "X-Dev-Token 헤더 필요")
        x_dev_token = "dev-local-token"

    if db is None:
        # FastAPI Depends는 별도, 여기는 sub-dependency 미사용. 라우터에서 db 명시 주입.
        raise HTTPException(500, "DB 세션 누락")

    th = hash_token(x_dev_token)
    dev = db.execute(select(Developer).where(Developer.api_token_hash == th)).scalar_one_or_none()
    if dev:
        return dev
    if settings.DEV_MODE:
        # auto-bootstrap dev account
        dev = Developer(
            email="dev@local",
            display_name="Local Developer",
            api_token_hash=th,
            verified=True,
        )
        db.add(dev)
        db.commit()
        db.refresh(dev)
        return dev
    raise HTTPException(status.HTTP_401_UNAUTHORIZED, "유효하지 않은 토큰")
