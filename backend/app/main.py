"""
FastAPI application entry point.
Registers all API routers, CORS middleware, and lifecycle events.
"""

import asyncio
import logging
import sys
from contextlib import asynccontextmanager

# Windows ProactorEventLoop does not support subprocess (ffmpeg keyframe extraction).
# Must switch to SelectorEventLoop before any async code runs.
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.logging_config import RequestLoggingMiddleware, setup_logging
from app.api import scripts, tts, avatars, videos, batches, assets, tasks, templates, auth as auth_api, users as users_api, admin as admin_api, dashboard as dashboard_api, digital_human

setup_logging()
logger = logging.getLogger("ai-spokesperson")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Starting %s v%s", settings.APP_NAME, settings.APP_VERSION)
    logger.info("Database: %s", settings.DATABASE_URL.split("@")[1] if "@" in settings.DATABASE_URL else settings.DATABASE_URL)
    logger.info("Redis: %s", settings.REDIS_URL)

    from app.database import engine
    from app.models.db_models import Base
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            await conn.execute(
                __import__("sqlalchemy").text("SELECT 1")
            )
        logger.info("Database connection OK")

        from app.database import async_session
        from app.services.task_service import TaskService
        from app.services.avatar_service import AvatarService
        async with async_session() as db:
            svc = TaskService(db)
            n = await svc.seed_demo_data()
            if n:
                logger.info("Seeded %d demo tasks for development", n)
        async with async_session() as db:
            avatar_svc = AvatarService(db)
            n = await avatar_svc.seed_demo_avatars()
            if n:
                logger.info("Seeded %d demo avatars for development", n)
        async with async_session() as db:
            from app.services.template_service import TemplateService
            template_svc = TemplateService(db)
            n = await template_svc.seed_demo_templates()
            if n:
                logger.info("Seeded %d demo templates for development", n)

    except Exception as e:
        logger.error("Database connection failed: %s", e)
        raise

    yield

    # Shutdown
    await engine.dispose()
    logger.info("Application shutdown complete")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    lifespan=lifespan,
)

# Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RequestLoggingMiddleware)

# --- Register API routers ---
app.include_router(scripts.router, prefix="/api/v1")
app.include_router(tts.router, prefix="/api/v1")
app.include_router(avatars.router, prefix="/api/v1")
app.include_router(videos.router, prefix="/api/v1")
app.include_router(batches.router, prefix="/api/v1")
app.include_router(assets.router, prefix="/api/v1")
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(templates.router, prefix="/api/v1")
app.include_router(auth_api.router, prefix="/api/v1")
app.include_router(users_api.router, prefix="/api/v1")
app.include_router(admin_api.router, prefix="/api/v1")
app.include_router(dashboard_api.router, prefix="/api/v1")
app.include_router(digital_human.router, prefix="/api/v1")


# --- Health check ---
@app.get("/health")
async def health_check():
    return JSONResponse({"status": "ok", "version": settings.APP_VERSION})

# --- Static files (mounted last to avoid route conflicts) ---
import os
_static_dir = os.path.join(os.path.dirname(__file__), "static")
if os.path.isdir(_static_dir):
    app.mount("/api/v1/static", StaticFiles(directory=_static_dir), name="static")
