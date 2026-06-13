"""
Video template service.
Manages the template library (CRUD) used in the video creation wizard.
See TECH_SPEC §6.4 Template DSL Design.
"""

import logging
import uuid as _uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select, func, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.template import (
    VideoTemplateResponse,
    VideoTemplateCreateRequest,
    VideoTemplateUpdateRequest,
)
from app.models.db_models import VideoTemplate as VideoTemplateORM

logger = logging.getLogger("ai-spokesperson")

SEED_TEMPLATES = [
    {
        "id": "a0000001-0001-0001-0001-000000000001",
        "name": "餐饮门店推广",
        "category": "本地生活",
        "thumbnail_url": "/template-restaurant.jpg",
        "duration": 15,
        "aspect_ratio": "9:16",
        "tags": ["餐饮", "促销"],
    },
    {
        "id": "a0000001-0001-0001-0001-000000000002",
        "name": "房产项目介绍",
        "category": "销售获客",
        "thumbnail_url": "/template-realestate.jpg",
        "duration": 20,
        "aspect_ratio": "9:16",
        "tags": ["房产", "介绍"],
    },
    {
        "id": "a0000001-0001-0001-0001-000000000003",
        "name": "电商商品种草",
        "category": "电商运营",
        "thumbnail_url": "/template-ecommerce.jpg",
        "duration": 15,
        "aspect_ratio": "9:16",
        "tags": ["电商", "种草"],
    },
    {
        "id": "a0000001-0001-0001-0001-000000000004",
        "name": "知识科普分享",
        "category": "教育",
        "thumbnail_url": "/bg-office.jpg",
        "duration": 30,
        "aspect_ratio": "9:16",
        "tags": ["知识", "教育"],
    },
    {
        "id": "a0000001-0001-0001-0001-000000000005",
        "name": "产品测评推荐",
        "category": "电商运营",
        "thumbnail_url": "/bg-abstract-tech.jpg",
        "duration": 25,
        "aspect_ratio": "9:16",
        "tags": ["测评", "科技"],
    },
    {
        "id": "a0000001-0001-0001-0001-000000000006",
        "name": "活动促销宣传",
        "category": "通用",
        "thumbnail_url": "/bg-nature.jpg",
        "duration": 15,
        "aspect_ratio": "9:16",
        "tags": ["促销", "活动"],
    },
]


class TemplateService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_templates(
        self,
        category: str | None = None,
    ) -> list[VideoTemplateResponse]:
        stmt = select(VideoTemplateORM).where(VideoTemplateORM.is_active == True)
        if category:
            stmt = stmt.where(VideoTemplateORM.category == category)
        stmt = stmt.order_by(VideoTemplateORM.created_at.asc())
        result = await self.db.execute(stmt)
        rows = result.scalars().all()
        return [self._orm_to_pydantic(r) for r in rows]

    async def get_template(self, template_id: str) -> VideoTemplateResponse:
        result = await self.db.execute(
            select(VideoTemplateORM).where(VideoTemplateORM.id == template_id)
        )
        row = result.scalar_one_or_none()
        if not row:
            raise ValueError("Template not found")
        return self._orm_to_pydantic(row)

    async def create_template(self, request: VideoTemplateCreateRequest) -> VideoTemplateResponse:
        template = VideoTemplateORM(
            id=str(_uuid.uuid4()),
            name=request.name,
            category=request.category,
            thumbnail_url=request.thumbnail_url,
            duration=request.duration,
            aspect_ratio=request.aspect_ratio,
            tags=request.tags,
            is_active=True,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        self.db.add(template)
        await self.db.commit()
        await self.db.refresh(template)
        return self._orm_to_pydantic(template)

    async def update_template(
        self, template_id: str, request: VideoTemplateUpdateRequest
    ) -> VideoTemplateResponse:
        result = await self.db.execute(
            select(VideoTemplateORM).where(VideoTemplateORM.id == template_id)
        )
        template = result.scalar_one_or_none()
        if not template:
            raise ValueError("Template not found")

        update_data = request.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(template, field, value)
        template.updated_at = datetime.now(timezone.utc)

        await self.db.commit()
        await self.db.refresh(template)
        return self._orm_to_pydantic(template)

    async def delete_template(self, template_id: str) -> None:
        result = await self.db.execute(
            select(VideoTemplateORM).where(VideoTemplateORM.id == template_id)
        )
        template = result.scalar_one_or_none()
        if not template:
            raise ValueError("Template not found")
        await self.db.delete(template)
        await self.db.commit()

    async def seed_demo_templates(self) -> int:
        existing = await self.db.execute(
            select(func.count()).select_from(VideoTemplateORM)
        )
        if (existing.scalar() or 0) > 0:
            return 0

        now = datetime.now(timezone.utc)
        count = 0
        for item in SEED_TEMPLATES:
            template = VideoTemplateORM(
                id=item["id"],
                name=item["name"],
                category=item["category"],
                thumbnail_url=item["thumbnail_url"],
                duration=item["duration"],
                aspect_ratio=item["aspect_ratio"],
                tags=item["tags"],
                created_at=now,
                updated_at=now,
            )
            self.db.add(template)
            count += 1

        await self.db.commit()
        logger.info("Seeded %d demo templates", count)
        return count

    @staticmethod
    def _orm_to_pydantic(orm: VideoTemplateORM) -> VideoTemplateResponse:
        return VideoTemplateResponse(
            id=orm.id,
            name=orm.name,
            category=orm.category,
            thumbnail_url=orm.thumbnail_url,
            duration=orm.duration or 15,
            aspect_ratio=orm.aspect_ratio or "9:16",
            tags=orm.tags or [],
            is_active=orm.is_active if orm.is_active is not None else True,
        )
