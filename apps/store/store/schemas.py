"""Pydantic 입출력 스키마."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class AppCard(BaseModel):
    """카탈로그 / 검색 결과 1행."""

    id: str
    name: str
    short_description: str | None = None
    icon: str
    version: str
    tier: Literal[1, 2]
    category: str
    author: dict
    downloads: int = 0
    rating: float | None = None
    rating_count: int = 0
    updated_at: datetime
    size: int


class AppCardList(BaseModel):
    items: list[AppCard]
    total: int
    page: int = 1


class AppDetail(BaseModel):
    id: str
    name: str
    short_description: str | None = None
    description: str | None = None
    icon: str
    screenshots: list[str] = []
    version: str
    tier: Literal[1, 2]
    category: str
    author: dict
    permissions: list[str] = []
    allowed_hosts: list[str] = []
    binaries: list[dict] = []
    downloads: int = 0
    rating: float | None = None
    rating_count: int = 0
    updated_at: datetime
    versions: list[str] = []


class UpdateInstalledItem(BaseModel):
    id: str
    version: str


class UpdateCheckRequest(BaseModel):
    tame_version: str = Field(alias="tameVersion")
    platform: str
    installed: list[UpdateInstalledItem]


class AppUpdateInfo(BaseModel):
    id: str
    from_version: str = Field(alias="from")
    to_version: str = Field(alias="to")
    is_major: bool = Field(alias="isMajor")
    changelog: str | None = None
    download_url: str = Field(alias="downloadUrl")
    sha256: str
    signature: str


class UpdateCheckResponse(BaseModel):
    shell_update: AppUpdateInfo | None = Field(default=None, alias="shellUpdate")
    app_updates: list[AppUpdateInfo] = Field(default_factory=list, alias="appUpdates")
    revoked: list[str] = Field(default_factory=list)


class ReportRequest(BaseModel):
    reason: Literal["malware", "infringement", "broken", "spam", "other"]
    detail: str | None = None


class ValidationCheck(BaseModel):
    name: str
    pass_: bool = Field(alias="pass")
    warnings: list[str] = []


class PublishResponse(BaseModel):
    status: Literal["approved", "rejected", "pending-review"]
    checks: list[ValidationCheck]
    published_at: datetime | None = None
    download_url: str | None = None
    errors: list[str] = []
