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


# ---------------------------------------------------------------------------
# Video creation request (wizard → backend)
# ---------------------------------------------------------------------------

class WizardBackground(BaseModel):
    type: str = "image"  # image / video / color
    url: Optional[str] = None
    color: Optional[str] = None


class WizardPauseConfig(BaseModel):
    punctuation: bool = True
    paragraph: bool = False


class VideoCreateRequest(BaseModel):
    """Request sent from the 5-step wizard to create a video generation job."""
    script_content: str = Field(..., description="完整口播脚本文本")
    script_title: str = Field("", description="脚本标题")
    avatar_id: str = Field(..., description="选中的数字人ID")
    avatar_name: str = Field("", description="数字人名称")
    voice_id: str = Field(..., description="选中的音色ID")
    voice_name: str = Field("", description="音色名称")
    voice_provider: str = Field("mock", description="TTS供应商")
    voice_speed: float = Field(1.0, ge=0.5, le=2.0)
    voice_pitch: int = Field(0, ge=-10, le=10)
    emotion_style: str = Field("平稳", description="情绪风格")
    pause_config: WizardPauseConfig = Field(default_factory=WizardPauseConfig)
    template_id: str = Field("", description="选中的模板ID")
    template_name: str = Field("", description="模板名称")
    template_title: str = Field("", description="模板主标题")
    template_subtitle: str = Field("", description="模板副标题")
    template_primary_color: str = Field("#FF6B35", description="主题色")
    background: WizardBackground = Field(default_factory=WizardBackground)
    bgm_url: Optional[str] = Field(None, description="背景音乐URL")
    bgm_name: Optional[str] = Field(None, description="背景音乐名称")
    sticker_ids: List[int] = Field(default_factory=list, description="启用的贴纸ID列表")


class VideoCreateResponse(BaseModel):
    id: str
    status: str
    message: str = "任务已创建"
