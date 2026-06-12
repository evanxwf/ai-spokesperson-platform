"""
Avatar / digital human request/response models.
See TECH_SPEC §4.4 and §4.5 API Design.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


class Avatar(BaseModel):
    id: str
    name: str
    provider: str  # heygen / did / guiji / custom
    provider_avatar_id: str
    gender: str  # male / female
    style: str  # professional / casual / friendly / luxury
    age_range: str  # 20-30 / 30-40 / 40-50
    clothing: str
    preview_image_url: str
    preview_video_url: str
    supported_languages: List[str] = Field(default_factory=list)
    description: str = ""
    is_active: bool = True
    usage_count: int = 0
    cost_per_minute: float = 0.0
    is_custom: bool = False
    trained_by: Optional[str] = None
    training_status: Optional[str] = None  # pending / training / ready / failed


class AvatarVideoRequest(BaseModel):
    script_id: str
    audio_id: str = Field(..., description="TTS生成的音频ID")
    avatar_id: str = Field(..., description="数字人ID")
    background_config: dict = Field(default_factory=dict)
    caption_config: Optional[dict] = Field(None, description="字幕配置")


class AvatarVideoResponse(BaseModel):
    id: str
    status: str  # queued / processing / completed / failed
    avatar_video_url: Optional[str] = None
    progress: float = 0.0
    estimated_duration: float = 0.0
    cost: float = 0.0


class AvatarCreateRequest(BaseModel):
    name: str
    provider: str = "custom"
    provider_avatar_id: str = ""
    gender: str  # male / female
    style: str  # professional / casual / friendly / luxury
    age_range: str = "20-30"
    clothing: str = ""
    description: str = ""
    preview_image_url: str
    preview_video_url: str = ""
    supported_languages: list[str] = ["zh"]
    cost_per_minute: float = 0.0
