"""정적 검증 게이트 — TAME 명세서 §7.4.

- 패키지 ZIP 무결성 + 크기 한도
- manifest.json 스키마 (Python측 zod 동등)
- id 정규식 + 소유권 prefix
- semver 단조 증가
- 아이콘 PNG (256×256 권장 — 강제 X)
- Tier 정합성 + permission 화이트리스트
- 코드 스캔 (eval/Function/child_process/fs/require dynamic)
- AllowedHosts 화이트리스트 (Tier 2)

5초 이내 동기 실행 목표. 외부 네트워크 호출 없음.
"""
import io
import json
import re
import struct
import zipfile
from typing import Any

from .config import settings


REVERSE_DNS_RE = re.compile(r"^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$")
SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$")
SUPPORTED_CATEGORIES = {
    "classroom", "instruction", "assessment", "document",
    "data", "communication", "subject", "utility",
}
SUPPORTED_PERMISSIONS = {
    "fs:read:user-pick", "fs:write:user-pick", "fs:read:app-data",
    "network:fetch", "shell:exec", "clipboard:write", "clipboard:read",
    "notifications", "printer",
}
FORBIDDEN_PATTERNS = [
    (re.compile(r"\beval\s*\("), "eval() 사용 금지"),
    (re.compile(r"\bnew\s+Function\s*\("), "new Function() 동적 코드 생성 금지"),
    (re.compile(r"child_process|spawn\s*\("), "child_process 직접 호출 금지 (shell 권한 사용)"),
    (re.compile(r"require\s*\(\s*[^'\"]"), "동적 require 금지"),
    (re.compile(r"document\.write\s*\("), "document.write 사용 금지"),
]


class ValidationError(Exception):
    pass


def _check(name: str, ok: bool, *, error: str | None = None, warn: list[str] | None = None) -> dict:
    return {
        "name": name,
        "pass": ok,
        "warnings": warn or ([] if ok else [error or "실패"]),
    }


def _is_png_256(data: bytes) -> tuple[bool, str | None]:
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n":
        return False, "PNG 시그니처 아님"
    width = struct.unpack(">I", data[16:20])[0]
    height = struct.unpack(">I", data[20:24])[0]
    if width != 256 or height != 256:
        return True, f"권장 256×256 — 현재 {width}×{height}"
    return True, None


def _read_zip_safely(zf: zipfile.ZipFile) -> dict[str, bytes]:
    """파일별 압축 해제 — 크기·개수·경로 검사."""
    files: dict[str, bytes] = {}
    total_size = 0
    if len(zf.infolist()) > settings.MAX_FILES:
        raise ValidationError(f"파일 수 초과: {len(zf.infolist())} > {settings.MAX_FILES}")
    for info in zf.infolist():
        if info.is_dir():
            continue
        # path traversal·절대경로 차단
        if info.filename.startswith("/") or ".." in info.filename.split("/"):
            raise ValidationError(f"비정상 경로: {info.filename}")
        if info.file_size > settings.MAX_UNZIPPED_SIZE:
            raise ValidationError(f"단일 파일 초과: {info.filename}")
        total_size += info.file_size
        if total_size > settings.MAX_UNZIPPED_SIZE:
            raise ValidationError(f"전체 압축 해제 크기 초과: {total_size}")
        files[info.filename] = zf.read(info)
    return files


def validate_package(
    package_bytes: bytes,
    *,
    expected_id: str | None = None,
    previous_version: str | None = None,
) -> tuple[bool, list[dict], dict[str, Any] | None]:
    """검증 실행. (passed, checks, manifest_dict) 반환.

    expected_id: 기존 앱 신버전 업로드 시 manifest.id와 일치 강제.
    previous_version: 신버전 업로드 시 semver 단조 증가 강제.
    """
    checks: list[dict] = []

    # 1. 패키지 크기
    if len(package_bytes) > settings.MAX_PACKAGE_SIZE:
        checks.append(_check("size", False, error=f"{len(package_bytes)} > {settings.MAX_PACKAGE_SIZE}"))
        return False, checks, None
    checks.append(_check("size", True))

    # 2. ZIP 무결성
    try:
        zf = zipfile.ZipFile(io.BytesIO(package_bytes))
    except zipfile.BadZipFile:
        checks.append(_check("zip", False, error="ZIP 손상"))
        return False, checks, None

    try:
        files = _read_zip_safely(zf)
    except ValidationError as e:
        checks.append(_check("zip-contents", False, error=str(e)))
        return False, checks, None
    checks.append(_check("zip", True))

    # 3. manifest.json
    if "manifest.json" not in files:
        checks.append(_check("manifest", False, error="manifest.json 없음"))
        return False, checks, None
    try:
        manifest = json.loads(files["manifest.json"].decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as e:
        checks.append(_check("manifest", False, error=f"JSON 파싱 실패: {e}"))
        return False, checks, None

    # 4. manifest schema (필수 필드)
    errors: list[str] = []
    if manifest.get("manifestVersion") != 1:
        errors.append("manifestVersion != 1")
    app_id = manifest.get("id", "")
    if not REVERSE_DNS_RE.match(app_id):
        errors.append(f"id 정규식 불일치: {app_id}")
    if expected_id and app_id != expected_id:
        errors.append(f"id 불일치: 기대 {expected_id}, 실제 {app_id}")
    version = manifest.get("version", "")
    if not SEMVER_RE.match(version):
        errors.append(f"version 정규식 불일치: {version}")
    if previous_version and not _semver_gt(version, previous_version):
        errors.append(f"version 단조 증가 위반: {previous_version} → {version}")
    if not isinstance(manifest.get("name"), str) or not manifest["name"]:
        errors.append("name 누락")
    author = manifest.get("author") or {}
    if not isinstance(author, dict) or not author.get("name"):
        errors.append("author.name 누락")
    tier = manifest.get("tier")
    if tier not in (1, 2):
        errors.append(f"tier 잘못됨: {tier}")
    category = manifest.get("category")
    if category not in SUPPORTED_CATEGORIES:
        errors.append(f"category 잘못됨: {category}")

    permissions = manifest.get("permissions") or []
    if not isinstance(permissions, list):
        errors.append("permissions가 배열 아님")
        permissions = []
    for p in permissions:
        if p not in SUPPORTED_PERMISSIONS:
            errors.append(f"permission 미지원: {p}")
    if tier == 1 and permissions:
        errors.append("Tier 1은 permission 비어 있어야 함")
    if "network:fetch" in permissions:
        hosts = manifest.get("allowedHosts") or []
        if not isinstance(hosts, list) or not hosts:
            errors.append("network:fetch 권한 시 allowedHosts 필수")

    if errors:
        checks.append(_check("manifest-schema", False, warn=errors))
        return False, checks, manifest
    checks.append(_check("manifest-schema", True))

    # 5. entry 파일 존재
    entry = manifest.get("entry") or {}
    main_path = entry.get("main") or "ui.html"
    if main_path not in files:
        checks.append(_check("entry", False, error=f"entry.main 누락: {main_path}"))
        return False, checks, manifest
    if entry.get("logic") and entry["logic"] not in files:
        checks.append(_check("entry-logic", False, error=f"entry.logic 누락: {entry['logic']}"))
        return False, checks, manifest
    checks.append(_check("entry", True))

    # 6. 아이콘 PNG (256×256 권장)
    icon_path = manifest.get("icon", "icon.png")
    if icon_path not in files:
        checks.append(_check("icon", False, error=f"아이콘 누락: {icon_path}"))
        return False, checks, manifest
    ok, warn = _is_png_256(files[icon_path])
    if not ok:
        checks.append(_check("icon", False, error=warn or "PNG 아님"))
        return False, checks, manifest
    checks.append(_check("icon", True, warn=[warn] if warn else None))

    # 7. 코드 스캔 — 금지 패턴
    code_warnings: list[str] = []
    for name, data in files.items():
        if not name.endswith((".js", ".html", ".mjs")):
            continue
        try:
            text = data.decode("utf-8", errors="ignore")
        except Exception:
            continue
        for rx, msg in FORBIDDEN_PATTERNS:
            if rx.search(text):
                code_warnings.append(f"{name}: {msg}")
    if code_warnings:
        checks.append(_check("code-scan", False, warn=code_warnings))
        return False, checks, manifest
    checks.append(_check("code-scan", True))

    return True, checks, manifest


def _semver_gt(a: str, b: str) -> bool:
    def parse(s: str):
        core, _, _pre = s.partition("-")
        return tuple(int(x) for x in core.split(".") if x.isdigit())
    return parse(a) > parse(b)
