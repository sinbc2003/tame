from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import __version__
from .config import settings
from .db import Base, engine
from .routes import catalog, apps, updates, publish, admin


def create_app() -> FastAPI:
    app = FastAPI(
        title="에듀신 스토어",
        description="TAME .eduapp 카탈로그·다운로드·자동 업데이트 백엔드",
        version=__version__,
    )

    # CORS — TAME Shell이 직접 호출. 운영 시 도메인 화이트리스트.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"] if settings.DEV_MODE else ["https://edu-shin.com"],
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["*"],
    )

    # /store/v1/* prefix
    PFX = "/store/v1"
    app.include_router(catalog.router, prefix=PFX)
    app.include_router(apps.router, prefix=PFX)
    app.include_router(updates.router, prefix=PFX)
    app.include_router(publish.router, prefix=PFX)
    app.include_router(admin.router, prefix=PFX)

    @app.get("/health")
    def health():
        return {"ok": True, "version": __version__, "dev": settings.DEV_MODE}

    @app.on_event("startup")
    def startup():
        Base.metadata.create_all(bind=engine)

    return app


app = create_app()
