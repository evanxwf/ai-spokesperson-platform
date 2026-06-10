"""
Video composition request/response models.
See TECH_SPEC §6.2 FFmpeg composition.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


class AvatarLayer(BaseModel):
    url: str
    chroma_key_color: str = "#00FF00"
    width_ratio: float = 0.85


class TitleLayer(BaseModel):
    text: str
    font_size: int = 68
    color: str = "#FFFFFF"
    stroke_width: int = 3
    stroke_color: str = "#000000"


class BackgroundLayer(BaseModel):
    type: str = "image"  # image / video / color
    url: Optional[str] = None
    color: str = "#000000"


class VideoCompositionConfig(BaseModel):
    background: BackgroundLayer = Field(default_factory=BackgroundLayer)
    avatar_video: Optional[AvatarLayer] = None
    title: Optional[TitleLayer] = None
    subtitle_ass: Optional[str] = Field(None, description="ASS字幕文件URL")
    product_image_url: Optional[str] = None
    bgm_url: Optional[str] = None
    audio_url: Optional[str] = None
    duration: float = Field(30.0, description="目标视频时长（秒）")
    output_id: str = Field(..., description="输出标识")


class VideoComposeResponse(BaseModel):
    id: str
    status: str  # queued / processing / completed / failed
    video_url: Optional[str] = None
    cover_url: Optional[str] = None
    duration: float = 0.0
    progress: float = 0.0
    cost: float = 0.0
