"""
Asset / material management models.
See TECH_SPEC §8.2 Asset metadata.
"""

from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class AssetType(str, Enum):
    IMAGE = "image"
    VIDEO = "video"
    AUDIO = "audio"


class AssetCategory(str, Enum):
    AVATAR = "avatar"
    BACKGROUND = "background"
    PRODUCT = "product"
    BGM = "bgm"
    STICKER = "sticker"
    COVER = "cover"


class Asset(BaseModel):
    id: str
    user_id: str
    workspace_id: Optional[str] = None

    name: str
    type: AssetType
    category: AssetCategory
    mime_type: str = ""
    size_bytes: int = 0

    storage_provider: str = "minio"  # minio / oss / cos / s3
    bucket: str = ""
    object_key: str = ""
    url: str
    thumbnail_url: str = ""

    width: Optional[int] = None
    height: Optional[int] = None
    duration: Optional[float] = None
    fps: Optional[int] = None
    bitrate: Optional[int] = None

    usage_count: int = 0
    last_used_at: Optional[datetime] = None

    tags: List[str] = Field(default_factory=list)
    description: Optional[str] = None
    metadata: dict = Field(default_factory=dict)

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class AssetListResponse(BaseModel):
    items: List[Asset]
    total: int
