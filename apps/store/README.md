# 에듀신 스토어 백엔드 (P3)

`.eduapp` 등록·검색·다운로드·자동 업데이트·통계를 담당하는 웹 서비스. `edu-shin.com/store` 서브패스로 배포 예정.

## 스택

- **Python 3.11+** / **FastAPI** / **Uvicorn**
- **SQLAlchemy 2** / **Alembic**
- 개발: SQLite (`store.db`)
- 운영: PostgreSQL 16
- 정적 파일: 로컬 디렉토리 (`storage/eduapps/`) — 운영 시 S3/CloudFront 또는 자체 CDN

## 빠른 시작 (개발)

```bash
cd apps/store
python -m venv .venv
source .venv/Scripts/activate    # Windows: .venv\Scripts\activate.bat
pip install -r requirements.txt

# DB 초기화 (sqlite)
alembic upgrade head

# 서버 실행
uvicorn store.main:app --reload --port 8088
```

API 문서: <http://localhost:8088/docs> (Swagger UI 자동)

## 디렉토리

```
apps/store/
├── store/
│   ├── __init__.py
│   ├── main.py              # FastAPI 앱 + CORS + 라우터 등록
│   ├── config.py            # 환경 변수 (DB URL, 스토리지 경로)
│   ├── db.py                # SQLAlchemy 엔진/세션
│   ├── models.py            # 테이블 모델 (apps, app_versions, ...)
│   ├── schemas.py           # Pydantic 입출력 스키마
│   ├── deps.py              # FastAPI 의존성 (DB 세션, 인증)
│   ├── validate.py          # .eduapp 정적 검증 게이트 (manifest, 코드 스캔)
│   ├── sign.py              # Ed25519 서명/검증 (P3 스코프 외 — placeholder)
│   ├── storage.py           # 파일 스토리지 (local/S3 추상화)
│   └── routes/
│       ├── __init__.py
│       ├── catalog.py       # GET /apps (검색·필터)
│       ├── apps.py          # GET /apps/{id}, /apps/{id}/versions, .../download
│       ├── updates.py       # POST /updates/check
│       ├── publish.py       # POST/PUT /apps (개발자 등록)
│       └── reports.py       # POST /apps/{id}/report
├── alembic/
│   ├── env.py
│   └── versions/
├── storage/                 # .eduapp 파일 저장 (gitignore)
├── requirements.txt
├── pyproject.toml
└── README.md
```

## REST API (TAME 명세서 §7.2 준거)

| 메서드 | 경로 | 용도 |
|---|---|---|
| GET | `/store/v1/apps` | 카탈로그 검색·필터 |
| GET | `/store/v1/apps/{id}` | 단일 앱 상세 |
| GET | `/store/v1/apps/{id}/versions` | 버전 목록 |
| GET | `/store/v1/apps/{id}/versions/{ver}/download` | .eduapp 다운로드 (302 → CDN) |
| POST | `/store/v1/updates/check` | 셸이 일괄 업데이트 확인 |
| POST | `/store/v1/apps` | 신규 ID 등록 (개발자) |
| PUT | `/store/v1/apps/{id}/versions` | 새 버전 업로드 (개발자) |
| POST | `/store/v1/apps/{id}/report` | 사용자 신고 |

전체 응답 형식은 [TAME_개발자명세서.docx §7.2](../../TAME_개발자명세서.docx) 또는 `routes/*.py` Pydantic 스키마 참고.

## 정적 검증 게이트 (`store/validate.py`)

`POST /apps` / `PUT versions` 응답 시간 5초 이내 목표. 게이트:

1. ZIP 무결성 + 크기 (50MB / unzipped 200MB / 5,000 파일)
2. `manifest.json` zod-style 스키마 (`@tame/manifest` 동등 검증)
3. `id` 정규식 + 소유권 (개발자 토큰 prefix 일치)
4. `version` semver 단조 증가
5. 아이콘 256×256 PNG 검사
6. Tier 정합성 (1: permissions=[], 2: permissions⊆화이트리스트)
7. AST 스캔 (eval/Function/child_process/fs 미사용)
8. 악성 도메인 블랙리스트
9. 바이너리 SHA-256 알려진 OK 목록
10. Ed25519 서명 발급 (단일 마스터 키)

## 운영 정책 (TAME 명세서 §7.5)

- 다운로드 임계점 1,000회 → 수동 심사 큐 자동 승격
- 회수 SLA: 신고 24시간 내
- ID 영구성: 4주 잠금 후 영구 봉인 (재할당 금지)
- Prerelease (`-beta.N`): 일반 카탈로그 미노출

## 마일스톤

- [x] **P3-0** 디렉토리 스캐폴드 + FastAPI hello + DB 스키마
- [ ] **P3-1** 카탈로그 + 다운로드 (목록·상세·다운로드 redirect)
- [ ] **P3-2** 업데이트 체크
- [ ] **P3-3** 등록·정적 검증 게이트
- [ ] **P3-4** 신고·회수
- [ ] **P3-5** Ed25519 서명 파이프라인 (마스터 키 보관 + 서명/검증)
- [ ] **P3-6** S3/CDN 통합
- [ ] **P3-7** 운영 배포 (edu-shin.com)
