"""
Video composition API routes.
See TECH_SPEC §6 and §11.1.
"""

import asyncio
import os
import uuid as _uuid

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session, get_db
from app.middleware.auth_middleware import get_current_user
from app.models.db_models import User, VideoJob as VideoJobORM, VideoAnalysis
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
        raise HTTPException(status_code=400, detail="链接格式不正确，请粘贴抖音分享链接")

    try:
        result = await douyin_download_service.download_from_link(req.url)
        return DownloadLinkResponse(**result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"服务器内部错误: {str(e)}")


# ── 视频解析端点 ──

from app.services.douyin_download_service import douyin_download_service
from app.services.video_analysis_runner import run_analysis

_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"


class AnalyzeLinkRequest(PydanticBaseModel):
    url: str


class AnalyzeLinkResponse(PydanticBaseModel):
    video_id: str
    analysis_id: str
    status: str


@router.post("/videos/analyze-from-link", response_model=AnalyzeLinkResponse)
async def analyze_from_link(
    req: AnalyzeLinkRequest,
    db: AsyncSession = Depends(get_db),
):
    """从抖音分享链接发起视频 AI 文案解析（异步后台执行）。"""
    try:
        dl = await douyin_download_service.download_from_link(req.url)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"服务器内部错误: {str(e)}")

    video_id = dl["video_id"]
    video_url = dl["video_url"]
    duration = (dl.get("duration", 0) or 0) // 1000  # 抖音返回毫秒，转秒（护栏 VIDEO_ANALYSIS_MAX_DURATION_S 按秒）

    # 缓存命中：已有完成的解析记录直接返回
    existing = (
        await db.execute(
            select(VideoAnalysis).where(
                VideoAnalysis.video_id == video_id,
                VideoAnalysis.status == "completed",
            )
        )
    ).scalars().first()
    if existing:
        return AnalyzeLinkResponse(
            video_id=video_id,
            analysis_id=existing.id,
            status="completed",
        )

    # 新建解析记录并投递后台任务
    analysis_id = str(_uuid.uuid4())
    db.add(VideoAnalysis(
        id=analysis_id,
        video_id=video_id,
        user_id=_DEFAULT_USER_ID,
        status="pending",
    ))
    await db.commit()
    asyncio.create_task(
        run_analysis(analysis_id, video_id, video_url, duration, _DEFAULT_USER_ID)
    )
    return AnalyzeLinkResponse(
        video_id=video_id,
        analysis_id=analysis_id,
        status="pending",
    )


@router.get("/videos/analysis/{video_id}")
async def get_analysis(video_id: str, db: AsyncSession = Depends(get_db)):
    """查询视频解析结果（按 video_id 取最新记录）。"""
    row = (
        await db.execute(
            select(VideoAnalysis)
            .where(VideoAnalysis.video_id == video_id)
            .order_by(VideoAnalysis.created_at.desc())
        )
    ).scalars().first()
    if row is None:
        raise HTTPException(status_code=404, detail="未找到解析记录")
    return {
        "status": row.status,
        "transcript": row.transcript,
        "visual_summary": row.visual_summary,
        "parsed_script": row.parsed_script,
        "error_message": row.error_message,
    }
