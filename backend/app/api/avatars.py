"""
Avatar / digital human API routes.
See TECH_SPEC §4.5 and §11.1.
"""

from typing import Optional
from fastapi import APIRouter, Query

from app.models.avatar import Avatar, AvatarVideoRequest, AvatarVideoResponse

router = APIRouter(tags=["avatars"])


@router.get("/avatars", response_model=list[Avatar])
async def list_avatars(
    provider: Optional[str] = Query(None),
    gender: Optional[str] = Query(None),
    style: Optional[str] = Query(None),
):
    raise NotImplementedError


@router.get("/avatars/{avatar_id}", response_model=Avatar)
async def get_avatar(avatar_id: str):
    raise NotImplementedError


@router.get("/avatars/{avatar_id}/preview")
async def preview_avatar(avatar_id: str):
    raise NotImplementedError


@router.post("/avatar-videos", response_model=AvatarVideoResponse)
async def create_avatar_video(request: AvatarVideoRequest):
    raise NotImplementedError


@router.get("/avatar-videos/{video_id}", response_model=AvatarVideoResponse)
async def get_avatar_video_status(video_id: str):
    raise NotImplementedError
