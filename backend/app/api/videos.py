"""
Video composition API routes.
See TECH_SPEC §6 and §11.1.
"""

import os

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session, get_db
from app.middleware.auth_middleware import get_current_user
from app.models.db_models import User, VideoJob as VideoJobORM
from app.models.video import (
    VideoCompositionConfig,
    VideoComposeResponse,
    VideoCreateRequest,
    VideoCreateResponse,
)
from app.services import point_service
from app.services.video_service import VideoService

router = APIRouter(tags=["videos"])


@router.post("/videos/create", response_model=VideoCreateResponse)
async def create_video(
    request: VideoCreateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a video generation job from the wizard and start the pipeline."""
    # Check point balance before creating
    balance = await point_service.get_balance(db, user.id)
    if balance < point_service.POINTS_PER_VIDEO:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=402,
            detail=f"积分不足，需要 {point_service.POINTS_PER_VIDEO} 积分，当前仅剩 {balance} 积分",
        )

    svc = VideoService()
    result = await svc.create_and_run(request, user_id=user.id)

    # Deduct points after job creation
    await point_service.consume(db, user.id, result.id)

    return result


@router.get("/videos/{video_id}/status")
async def get_video_status(video_id: str):
    """Poll the status and progress of a video generation job."""
    svc = VideoService()
    try:
        return await svc.get_status(video_id)
    except ValueError as e:
        return JSONResponse({"detail": str(e)}, status_code=404)


@router.post("/videos/compose", response_model=VideoComposeResponse)
async def compose_video(config: VideoCompositionConfig):
    raise NotImplementedError


@router.get("/videos/item/{video_id}", response_model=VideoComposeResponse)
async def get_video(video_id: str):
    async with async_session() as db:
        result = await db.execute(
            select(VideoJobORM).where(VideoJobORM.id == video_id)
        )
        job = result.scalar_one_or_none()
        if not job or not job.final_video_url:
            return JSONResponse({"detail": "Video not found"}, status_code=404)
        return VideoComposeResponse(
            id=job.id,
            status=job.status,
            video_url=job.final_video_url,
            progress=job.progress or 100.0,
        )


@router.get("/videos/item/{video_id}/download")
async def download_video(video_id: str):
    async with async_session() as db:
        result = await db.execute(
            select(VideoJobORM).where(VideoJobORM.id == video_id)
        )
        job = result.scalar_one_or_none()
        if not job or not job.final_video_url:
            return JSONResponse({"detail": "Video not found"}, status_code=404)

        # Map URL path to local file path
        url_path = job.final_video_url
        if url_path.startswith("/api/v1/static/"):
            rel = url_path[len("/api/v1/static/"):]
            _static_dir = os.path.join(os.path.dirname(__file__), "..", "static")
            file_path = os.path.join(_static_dir, rel)
        else:
            return JSONResponse({"detail": "Invalid video URL"}, status_code=500)

        if not os.path.isfile(file_path):
            return JSONResponse({"detail": "Video file not found on disk"}, status_code=404)

        filename = f"{job.id}.mp4"
        return FileResponse(
            file_path,
            media_type="video/mp4",
            filename=filename,
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )


# ── Douyin video download endpoint ──

from pydantic import BaseModel as PydanticBaseModel


class DownloadLinkRequest(PydanticBaseModel):
    url: str


class DownloadLinkResponse(PydanticBaseModel):
    video_url: str
    cover_url: str = ""
    title: str = ""
    duration: int = 0
    author: str = ""
    video_id: str = ""


@router.post("/videos/download-from-link", response_model=DownloadLinkResponse)
async def download_from_link(req: DownloadLinkRequest):
    """Download a Douyin video from a share link and store in MinIO."""
    import re
    if not re.search(r"(v\.douyin\.com|douyin\.com/)", req.url):
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="链接格式不正确，请粘贴抖音分享链接")

    from app.services.douyin_download_service import douyin_download_service
    try:
        result = await douyin_download_service.download_from_link(req.url)
        return DownloadLinkResponse(**result)
    except ValueError as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=f"服务器内部错误: {str(e)}")
