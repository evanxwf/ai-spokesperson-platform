"""
数字人视频 API 路由。
提供图片上传、数字人视频创建（异步后台）、状态查询三个端点。
"""

import uuid as _uuid
import asyncio

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.db_models import DigitalHumanVideo
from app.core.storage import get_storage
from app.config import settings
from app.services.digital_human_runner import run_digital_human

router = APIRouter(tags=["digital-human"])

_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"


class CreateDHRequest(BaseModel):
    image_url: str
    script_text: str
    voice_id: str = "longxiaochun"
    source_video_id: str | None = None


class CreateDHResponse(BaseModel):
    job_id: str
    status: str


@router.post("/digital-human/upload-image")
async def upload_image(file: UploadFile = File(...)):
    if file.content_type not in ("image/jpeg", "image/png"):
        raise HTTPException(status_code=400, detail="仅支持 JPG/PNG 图片")
    data = await file.read()
    if len(data) > settings.DIGITAL_HUMAN_IMAGE_MAX_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"图片不能超过 {settings.DIGITAL_HUMAN_IMAGE_MAX_MB}MB")
    ext = "png" if file.content_type == "image/png" else "jpg"
    key = f"avatars/{_uuid.uuid4()}.{ext}"
    url = await get_storage().upload(key, data, content_type=file.content_type)
    return {"image_url": url}


@router.post("/digital-human/create", response_model=CreateDHResponse)
async def create_dh(req: CreateDHRequest, db: AsyncSession = Depends(get_db)):
    if not req.image_url or not req.script_text:
        raise HTTPException(status_code=400, detail="缺少图片或口播稿")
    job_id = str(_uuid.uuid4())
    db.add(DigitalHumanVideo(
        id=job_id,
        user_id=_DEFAULT_USER_ID,
        source_video_id=req.source_video_id,
        image_url=req.image_url,
        script_text=req.script_text,
        voice_id=req.voice_id,
        status="pending",
    ))
    await db.commit()
    asyncio.create_task(run_digital_human(job_id, req.image_url, req.script_text, req.voice_id))
    return CreateDHResponse(job_id=job_id, status="pending")


@router.get("/digital-human/{job_id}")
async def get_dh(job_id: str, db: AsyncSession = Depends(get_db)):
    try:
        _uuid.UUID(job_id)  # 非法 UUID → 视为未找到，避免 DB 抛错变 500
    except ValueError:
        raise HTTPException(status_code=404, detail="未找到任务")
    row = await db.get(DigitalHumanVideo, job_id)
    if row is None:
        raise HTTPException(status_code=404, detail="未找到任务")
    return {
        "status": row.status,
        "video_url": row.video_url,
        "audio_url": row.audio_url,
        "error_message": row.error_message,
    }
