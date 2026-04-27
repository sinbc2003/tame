"""테이블 모델 — TAME 개발자 명세서 §7.3.

스키마는 SQLite 호환 (운영은 PostgreSQL).
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .db import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class Developer(Base):
    __tablename__ = "developers"

    id = Column(String(36), primary_key=True, default=_uuid)
    email = Column(String(255), unique=True, nullable=False)
    display_name = Column(String(120), nullable=False)
    api_token_hash = Column(String(128), nullable=False)
    verified = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=_now)


class App(Base):
    __tablename__ = "apps"

    id = Column(String(120), primary_key=True)  # reverse-DNS
    owner_dev_id = Column(String(36), ForeignKey("developers.id"), nullable=False)
    current_version = Column(String(40), nullable=False)
    category = Column(String(40), nullable=False)
    tier = Column(Integer, nullable=False)
    status = Column(String(20), default="active")  # active | revoked | hidden
    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    versions = relationship("AppVersion", back_populates="app", cascade="all, delete-orphan")
    reports = relationship("AppReport", back_populates="app", cascade="all, delete-orphan")

    __table_args__ = (CheckConstraint("tier IN (1, 2)", name="ck_tier_valid"),)


class AppVersion(Base):
    __tablename__ = "app_versions"

    app_id = Column(String(120), ForeignKey("apps.id"), primary_key=True)
    version = Column(String(40), primary_key=True)  # semver
    manifest = Column(JSON, nullable=False)
    package_url = Column(String(500), nullable=False)
    package_sha256 = Column(String(64), nullable=False)
    signature = Column(String(256), nullable=False)
    size_bytes = Column(BigInteger, nullable=False)
    release_notes = Column(Text)
    is_prerelease = Column(Boolean, default=False)
    published_at = Column(DateTime(timezone=True), default=_now)

    app = relationship("App", back_populates="versions")


class AppValidation(Base):
    __tablename__ = "app_validations"

    app_id = Column(String(120), primary_key=True)
    version = Column(String(40), primary_key=True)
    checks = Column(JSON, nullable=False)
    passed = Column(Boolean, nullable=False)
    validated_at = Column(DateTime(timezone=True), default=_now)


class AppDownloadDaily(Base):
    __tablename__ = "app_downloads_daily"

    app_id = Column(String(120), primary_key=True)
    version = Column(String(40), primary_key=True)
    date = Column(String(10), primary_key=True)  # YYYY-MM-DD
    platform = Column(String(20), primary_key=True)
    count = Column(Integer, nullable=False, default=0)


class AppRating(Base):
    __tablename__ = "app_ratings"

    app_id = Column(String(120), primary_key=True)
    device_hash = Column(String(64), primary_key=True)
    rating = Column(Integer, nullable=False)
    comment = Column(Text)
    created_at = Column(DateTime(timezone=True), default=_now)

    __table_args__ = (CheckConstraint("rating BETWEEN 1 AND 5", name="ck_rating_range"),)


class AppReport(Base):
    __tablename__ = "app_reports"

    id = Column(Integer, primary_key=True, autoincrement=True)
    app_id = Column(String(120), ForeignKey("apps.id"), nullable=False)
    reason = Column(String(40), nullable=False)
    detail = Column(Text)
    created_at = Column(DateTime(timezone=True), default=_now)
    resolved_at = Column(DateTime(timezone=True))

    app = relationship("App", back_populates="reports")
