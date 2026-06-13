"""
Video template request/response models.
See TECH_SPEC §6.4 Template DSL Design.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


class VideoTemplateResponse(BaseModel):
    id: str
    name: str
    category: str
    thumbnail_url: str
    duration: int = 15
    aspect_ratio: str = "9:16"
    tags: List[str] = Field(default_factory=list)
    is_active: bool = True


class VideoTemplateCreateRequest(BaseModel):
    name: str
    category: str
    thumbnail_url: str
    duration: int = 15
    aspect_ratio: str = "9:16"
    tags: List[str] = Field(default_factory=list)


class VideoTemplateUpdateRequest(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    thumbnail_url: Optional[str] = None
    duration: Optional[int] = None
    aspect_ratio: Optional[str] = None
    tags: Optional[List[str]] = None
    is_active: Optional[bool] = None
