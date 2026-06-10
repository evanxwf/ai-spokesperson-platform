"""
FastAPI application entry point.
Registers all API routers, CORS middleware, and lifecycle events.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.api import scripts, tts, avatars, videos, batches, assets


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    yield
    # Shutdown


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Register API routers ---
app.include_router(scripts.router, prefix="/api/v1")
app.include_router(tts.router, prefix="/api/v1")
app.include_router(avatars.router, prefix="/api/v1")
app.include_router(videos.router, prefix="/api/v1")
app.include_router(batches.router, prefix="/api/v1")
app.include_router(assets.router, prefix="/api/v1")


# --- Health check ---
@app.get("/health")
async def health_check():
    return JSONResponse({"status": "ok", "version": settings.APP_VERSION})
