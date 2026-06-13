"""
TTS synthesis request/response models.
See TECH_SPEC §3.4 API Design.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


class TTSSynthesizeRequest(BaseModel):
    script_id: Optional[str] = Field(None, description="关联脚本ID（与text二选一）")
    text: Optional[str] = Field(None, description="直接输入文本")
    voice_id: str = Field(..., description="音色ID")
    provider: str = Field("mock", description="供应商：mock/volcano/xunfei/elevenlabs/azure")
    speed: float = Field(1.0, ge=0.5, le=2.0, description="语速")
    pitch: int = Field(0, ge=-10, le=10, description="音调")
    emotion: str = Field("neutral", description="情绪风格")
    pause_config: Optional[dict] = Field(None, description="停顿配置")


class TTSSynthesizeResponse(BaseModel):
    id: str
    audio_url: str
    duration: float
    waveform_data: List[float] = Field(default_factory=list)
    cost: float
    latency_ms: int


class Voice(BaseModel):
    id: str
    name: str
    provider: str
    gender: str
    style: str
    language: str
    preview_url: Optional[str] = None
