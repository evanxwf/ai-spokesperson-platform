"""
Avatar / digital human API routes.
See TECH_SPEC §4.5 and §11.1.
"""

from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.avatar import Avatar, AvatarCreateRequest, AvatarVideoRequest, AvatarVideoResponse
from app.services.avatar_service import AvatarService

router = APIRouter(tags=["avatars"])


@router.get("/avatars", response_model=list[Avatar])
async def list_avatars(
    provider: Optional[str] = Query(None),
    gender: Optional[str] = Query(None),
    style: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    svc = AvatarService(db)
    return await svc.list_avatars(provider=provider, gender=gender, style=style)


@router.post("/avatars", response_model=Avatar, status_code=201)
async def create_avatar(request: AvatarCreateRequest, db: AsyncSession = Depends(get_db)):
    svc = AvatarService(db)
    return await svc.create_avatar(request)


@router.get("/avatars/{avatar_id}", response_model=Avatar)
async def get_avatar(avatar_id: str, db: AsyncSession = Depends(get_db)):
    svc = AvatarService(db)
    try:
        return await svc.get_avatar(avatar_id)
    except ValueError:
        return JSONResponse({"detail": "Avatar not found"}, status_code=404)


@router.delete("/avatars/{avatar_id}")
async def delete_avatar(avatar_id: str, db: AsyncSession = Depends(get_db)):
    svc = AvatarService(db)
    try:
        await svc.delete_avatar(avatar_id)
        return {"status": "deleted", "id": avatar_id}
    except ValueError:
        return JSONResponse({"detail": "Avatar not found"}, status_code=404)


@router.get("/avatars/{avatar_id}/preview")
async def preview_avatar(avatar_id: str, db: AsyncSession = Depends(get_db)):
    svc = AvatarService(db)
    try:
        avatar = await svc.get_avatar(avatar_id)
        return {"preview_image_url": avatar.preview_image_url, "preview_video_url": avatar.preview_video_url}
    except ValueError:
        return JSONResponse({"detail": "Avatar not found"}, status_code=404)


@router.post("/avatar-videos", response_model=AvatarVideoResponse)
async def create_avatar_video(request: AvatarVideoRequest, db: AsyncSession = Depends(get_db)):
    svc = AvatarService(db)
    try:
        return await svc.create_video(request)
    except NotImplementedError:
        return JSONResponse({"detail": "Avatar video generation not yet implemented"}, status_code=501)


@router.get("/avatar-videos/{video_id}", response_model=AvatarVideoResponse)
async def get_avatar_video_status(video_id: str, db: AsyncSession = Depends(get_db)):
    svc = AvatarService(db)
    try:
        return await svc.get_video_status(video_id)
    except NotImplementedError:
        return JSONResponse({"detail": "Avatar video status not yet implemented"}, status_code=501)
