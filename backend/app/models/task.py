"""
Task list API models — unified view across all VideoJobs.
"""
from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class TaskStatusFilter(str, Enum):
    ALL = "all"
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class TaskTypeFilter(str, Enum):
    ALL = "all"
    SINGLE = "single"
    BATCH = "batch"


class TaskItem(BaseModel):
    id: str
    name: str
    type: str  # "single" | "batch"
    batch_id: Optional[str] = None
    batch_name: Optional[str] = None
    status: str
    progress: float = 0.0
    error_message: Optional[str] = None
    final_video_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    audio_url: Optional[str] = None
    cost_total: float = 0.0
    latency_ms: Optional[int] = None
    created_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class TaskListResult(BaseModel):
    items: list[TaskItem]
    total: int
    page: int
    limit: int


class TaskDetail(TaskItem):
    script_config: dict = Field(default_factory=dict)
    script_result: Optional[dict] = None
    tts_config: dict = Field(default_factory=dict)
    avatar_config: dict = Field(default_factory=dict)
    template_config: dict = Field(default_factory=dict)
    avatar_video_url: Optional[str] = None
    subtitle_url: Optional[str] = None
    retry_count: int = 0
    updated_at: Optional[datetime] = None
