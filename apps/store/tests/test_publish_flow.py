"""P3 통합 테스트 — publish → list → detail → updates → download.

uvicorn 없이 TestClient로 in-process 실행. 실제 .eduapp 패키지 사용.
"""
import os
import sys
import tempfile
from pathlib import Path

# 프로젝트 루트 import 경로 추가
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

# 테스트용 임시 storage·db
TMP = Path(tempfile.mkdtemp(prefix="tame-store-test-"))
os.environ["STORE_DATABASE_URL"] = f"sqlite:///{TMP / 'test.db'}"
os.environ["STORE_STORAGE_DIR"] = str(TMP / "eduapps")
os.environ["STORE_SIGNING_KEY"] = str(TMP / "master.key")
os.environ["STORE_DEV"] = "1"

from fastapi.testclient import TestClient  # noqa: E402

from store.main import app as fastapi_app  # noqa: E402
from store.db import Base, engine  # noqa: E402

# 테이블 새로 생성 (테스트 격리)
Base.metadata.drop_all(bind=engine)
Base.metadata.create_all(bind=engine)

client = TestClient(fastapi_app)

# 실제 빌드된 .eduapp 사용
SHELL_ROOT = ROOT.parent.parent  # apps/store → apps → tame-shell
EXAMPLE_PKG = SHELL_ROOT / "examples" / "polynomial-divide.eduapp"
assert EXAMPLE_PKG.exists(), f"테스트용 .eduapp 없음: {EXAMPLE_PKG}"


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True


def test_publish_new_app():
    pkg_bytes = EXAMPLE_PKG.read_bytes()
    r = client.post(
        "/store/v1/apps",
        files={"package": ("polynomial-divide.eduapp", pkg_bytes, "application/zip")},
        data={"release_notes": "첫 릴리스 — 다항식 나머지정리·조립제법"},
        headers={"X-Dev-Token": "dev-test"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    print("publish:", body)
    assert body["status"] == "approved"
    assert body["download_url"].startswith("/store/v1/apps/")


def test_list_catalog():
    r = client.get("/store/v1/apps")
    assert r.status_code == 200
    body = r.json()
    assert body["total"] >= 1
    assert any(item["id"] == "kr.edushin.polynomial-divide" for item in body["items"])


def test_app_detail():
    r = client.get("/store/v1/apps/kr.edushin.polynomial-divide")
    assert r.status_code == 200
    body = r.json()
    assert body["tier"] == 1
    assert body["category"] == "subject"


def test_updates_check_no_update():
    """이미 최신 버전을 가진 셸은 업데이트 받지 않음."""
    detail = client.get("/store/v1/apps/kr.edushin.polynomial-divide").json()
    cur = detail["version"]
    r = client.post(
        "/store/v1/updates/check",
        json={"tameVersion": "0.1.0", "platform": "win",
              "installed": [{"id": "kr.edushin.polynomial-divide", "version": cur}]},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["appUpdates"] == []


def test_updates_check_old_version():
    """오래된 버전은 업데이트 정보 받음."""
    r = client.post(
        "/store/v1/updates/check",
        json={"tameVersion": "0.1.0", "platform": "win",
              "installed": [{"id": "kr.edushin.polynomial-divide", "version": "0.0.1"}]},
    )
    assert r.status_code == 200
    body = r.json()
    assert len(body["appUpdates"]) == 1
    upd = body["appUpdates"][0]
    assert upd["sha256"] and upd["signature"]


def test_download():
    r = client.get(
        "/store/v1/apps/kr.edushin.polynomial-divide/versions/0.1.0/download",
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) TAME/0.1"},
    )
    assert r.status_code == 200
    assert "X-Tame-Sha256" in r.headers
    assert "X-Tame-Signature" in r.headers
    assert len(r.content) > 1000


def test_publish_new_version():
    """동일 ID에 0.1.0 → 0.2.0 새 버전 업로드 (manifest 수정)."""
    import zipfile, io, json
    pkg_bytes = EXAMPLE_PKG.read_bytes()
    new_pkg = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(pkg_bytes)) as zin, zipfile.ZipFile(new_pkg, "w", zipfile.ZIP_DEFLATED) as zout:
        for info in zin.infolist():
            data = zin.read(info)
            if info.filename == "manifest.json":
                m = json.loads(data.decode())
                m["version"] = "0.2.0"
                data = json.dumps(m, ensure_ascii=False).encode()
            zout.writestr(info, data)
    r = client.put(
        "/store/v1/apps/kr.edushin.polynomial-divide/versions",
        files={"package": ("polynomial-divide-0.2.0.eduapp", new_pkg.getvalue(), "application/zip")},
        data={"release_notes": "0.2.0 변경 노트"},
        headers={"X-Dev-Token": "dev-test"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "approved"

    # 카탈로그·detail 모두 0.2.0 반영
    detail = client.get("/store/v1/apps/kr.edushin.polynomial-divide").json()
    assert detail["version"] == "0.2.0"


def test_reject_bad_manifest():
    """manifest 손상된 패키지는 rejected."""
    import zipfile, io
    bad = io.BytesIO()
    with zipfile.ZipFile(bad, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", "not json")
        z.writestr("ui.html", "<html></html>")
        z.writestr("icon.png", b"\x89PNG\r\n\x1a\n" + b"\x00" * 100)
    r = client.post(
        "/store/v1/apps",
        files={"package": ("bad.eduapp", bad.getvalue(), "application/zip")},
        data={"release_notes": ""},
        headers={"X-Dev-Token": "dev-bad-test"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "rejected"


def test_public_key():
    r = client.get("/store/v1/apps/_meta/public-key")
    assert r.status_code == 200
    body = r.json()
    assert body["alg"] == "Ed25519"
    assert len(body["publicKey"]) > 30


def test_user_can_report():
    r = client.post(
        "/store/v1/apps/kr.edushin.polynomial-divide/report",
        json={"reason": "broken", "detail": "수식이 안 보입니다"},
    )
    assert r.status_code == 200
    assert r.json()["ok"] is True


def test_admin_requires_token():
    r = client.get("/store/v1/admin/reports")
    assert r.status_code == 401


def test_admin_list_reports():
    r = client.get(
        "/store/v1/admin/reports",
        headers={"X-Admin-Token": "admin-local-token"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["pending"] >= 1
    assert body["items"][0]["app_id"] == "kr.edushin.polynomial-divide"


def test_admin_resolve_report():
    # 가장 최근 신고 가져와 처리
    rs = client.get(
        "/store/v1/admin/reports",
        headers={"X-Admin-Token": "admin-local-token"},
    ).json()
    rid = rs["items"][0]["id"]
    r = client.post(
        f"/store/v1/admin/reports/{rid}/resolve",
        headers={"X-Admin-Token": "admin-local-token"},
    )
    assert r.status_code == 200
    assert r.json()["ok"] is True

    # 같은 신고 재호출 → alreadyResolved
    r2 = client.post(
        f"/store/v1/admin/reports/{rid}/resolve",
        headers={"X-Admin-Token": "admin-local-token"},
    )
    assert r2.json().get("alreadyResolved") is True


def test_admin_revoke_app_propagates_to_updates():
    """앱 회수 → 다음 update check에서 revoked 리스트에 포함."""
    r = client.post(
        "/store/v1/admin/apps/kr.edushin.polynomial-divide/status",
        json={"status": "revoked", "note": "테스트 회수"},
        headers={"X-Admin-Token": "admin-local-token"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["newStatus"] == "revoked"

    # 셸이 update check 호출 시 revoked 포함
    r2 = client.post(
        "/store/v1/updates/check",
        json={"tameVersion": "0.1.0", "platform": "win",
              "installed": [{"id": "kr.edushin.polynomial-divide", "version": "0.0.1"}]},
    )
    assert r2.status_code == 200
    body2 = r2.json()
    assert "kr.edushin.polynomial-divide" in body2["revoked"]

    # 카탈로그에서 사라짐 (status='revoked'는 catalog 필터에서 제외)
    catalog = client.get("/store/v1/apps").json()
    assert all(it["id"] != "kr.edushin.polynomial-divide" for it in catalog["items"])

    # 복구
    r3 = client.post(
        "/store/v1/admin/apps/kr.edushin.polynomial-divide/status",
        json={"status": "active", "note": "오인 회수 — 복구"},
        headers={"X-Admin-Token": "admin-local-token"},
    )
    assert r3.json()["newStatus"] == "active"


if __name__ == "__main__":
    # 단순 실행: pytest 없이도 직접 호출
    tests = [
        test_health, test_publish_new_app, test_list_catalog, test_app_detail,
        test_updates_check_no_update, test_updates_check_old_version,
        test_download, test_publish_new_version, test_reject_bad_manifest,
        test_public_key,
        test_user_can_report, test_admin_requires_token,
        test_admin_list_reports, test_admin_resolve_report,
        test_admin_revoke_app_propagates_to_updates,
    ]
    failures = 0
    for t in tests:
        try:
            t()
            print(f"  PASS {t.__name__}")
        except AssertionError as e:
            failures += 1
            print(f"  FAIL {t.__name__}: {e}")
        except Exception as e:
            failures += 1
            print(f"  ERROR {t.__name__}: {e!r}")
    print(f"\n결과: {len(tests) - failures}/{len(tests)} 통과")
    sys.exit(0 if failures == 0 else 1)
