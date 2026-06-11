"""
Batch job and video job models.
See TECH_SPEC §7.1 task state machine and §7.2 Celery task chain.
"""

from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class VideoJobStatus(str, Enum):
    PENDING = "pending"
    QUEUED = "queued"
    SCRIPT_GENERATING = "script_generating"
    TTS_SYNTHESIZING = "tts_synthesizing"
    AVATAR_RENDERING = "avatar_rendering"
    SUBTITLE_GENERATING = "subtitle_generating"
    VIDEO_COMPOSING = "video_composing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"
    RETRYING = "retrying"


class VideoJob(BaseModel):
    id: str
    batch_id: Optional[str] = None
    status: VideoJobStatus = VideoJobStatus.PENDING
    priority: int = Field(5, ge=1, le=10)

    script_config: dict = Field(default_factory=dict)
    tts_config: dict = Field(default_factory=dict)
    avatar_config: dict = Field(default_factory=dict)
    template_config: dict = Field(default_factory=dict)

    script_result: Optional[dict] = None
    audio_url: Optional[str] = None
    avatar_video_url: Optional[str] = None
    subtitle_url: Optional[str] = None

    final_video_url: Optional[str] = None
    cover_image_url: Optional[str] = None

    progress: float = 0.0
    cost_total: float = 0.0
    latency_ms: int = 0
    error_message: Optional[str] = None
    retry_count: int = 0

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class BatchJobCreate(BaseModel):
    name: str = Field(..., description="批量任务名称")
    source_file: str = Field(..., description="Excel/CSV文件URL")
    source_data: List[dict] = Field(default_factory=list, description="Parsed row data")
    field_mapping: dict = Field(default_factory=dict, description="字段映射")
    default_config: dict = Field(default_factory=dict, description="默认配置（TTS/数字人/模板）")


class BatchJob(BaseModel):
    id: str
    name: str
    status: VideoJobStatus = VideoJobStatus.PENDING
    user_id: str
    workspace_id: Optional[str] = None

    source_file: str
    source_data: List[dict] = Field(default_factory=list)
    field_mapping: dict = Field(default_factory=dict)
    default_config: dict = Field(default_factory=dict)

    total_jobs: int = 0
    completed_jobs: int = 0
    failed_jobs: int = 0
    processing_jobs: int = 0
    total_cost: float = 0.0

    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class FileParseResult(BaseModel):
    """Result of parsing an uploaded Excel/CSV file."""
    columns: List[str] = Field(..., description="Detected column headers")
    preview_rows: List[dict] = Field(..., description="First 5 rows as dicts")
    row_count: int = Field(..., description="Total data rows (excluding header)")
    file_name: str = Field(..., description="Original file name")
