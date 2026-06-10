"""
Video composition API routes.
See TECH_SPEC §6 and §11.1.
"""

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.models.video import VideoCompositionConfig, VideoComposeResponse

router = APIRouter(tags=["videos"])


@router.post("/videos/compose", response_model=VideoComposeResponse)
async def compose_video(config: VideoCompositionConfig):
    raise NotImplementedError


@router.get("/videos/{video_id}", response_model=VideoComposeResponse)
async def get_video(video_id: str):
    raise NotImplementedError


@router.get("/videos/{video_id}/download")
async def download_video(video_id: str):
    raise NotImplementedError
