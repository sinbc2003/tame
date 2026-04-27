"""개발자 .eduapp 업로드 — 정적 검증 게이트 포함.

P3-0: 스캐폴드만. 실제 검증·서명·DB 기록은 P3-3에서 채움.
"""
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from ..schemas import PublishResponse, ValidationCheck

router = APIRouter(prefix="/apps", tags=["publish"])


@router.post("", response_model=PublishResponse)
async def register_app(package: UploadFile = File(...), release_notes: str = Form("")):
    """신규 앱 ID 등록 + 첫 버전 업로드."""
    raise HTTPException(status_code=501, detail="P3-3에서 구현 예정 (정적 검증 게이트 + Ed25519 서명)")


@router.put("/{app_id}/versions", response_model=PublishResponse)
async def upload_version(app_id: str, package: UploadFile = File(...), release_notes: str = Form("")):
    """기존 앱의 신규 버전 업로드."""
    raise HTTPException(status_code=501, detail="P3-3에서 구현 예정")
