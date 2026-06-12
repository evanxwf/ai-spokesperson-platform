"""
Avatar / digital human service.
Manages avatar library and orchestrates digital human video generation.
See TECH_SPEC §4.3 HeyGen API integration and §4.4 avatar management.
"""

import logging
import uuid as _uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select, func, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.avatar import (
    Avatar,
    AvatarCreateRequest,
    AvatarVideoRequest,
    AvatarVideoResponse,
)
from app.models.db_models import Avatar as AvatarORM

logger = logging.getLogger("ai-spokesperson")

SEED_AVATARS = [
    {
        "id": "a0000001-0001-0001-0001-000000000001",
        "name": "林小雅",
        "provider": "builtin",
        "provider_avatar_id": "builtin-01",
        "gender": "female",
        "style": "professional",
        "age_range": "20-30",
        "clothing": "商务套装",
        "description": "专业干练，适合商务场景和企业宣传",
        "preview_image_url": "https://randomuser.me/api/portraits/women/44.jpg",
        "preview_video_url": "",
        "supported_languages": ["zh"],
        "cost_per_minute": 0.0,
    },
    {
        "id": "a0000001-0001-0001-0001-000000000002",
        "name": "陈志远",
        "provider": "builtin",
        "provider_avatar_id": "builtin-02",
        "gender": "male",
        "style": "professional",
        "age_range": "30-40",
        "clothing": "西装正装",
        "description": "稳重自信，适合企业宣传和财经类内容",
        "preview_image_url": "https://randomuser.me/api/portraits/men/52.jpg",
        "preview_video_url": "",
        "supported_languages": ["zh"],
        "cost_per_minute": 0.0,
    },
    {
        "id": "a0000001-0001-0001-0001-000000000003",
        "name": "王甜甜",
        "provider": "builtin",
        "provider_avatar_id": "builtin-03",
        "gender": "female",
        "style": "casual",
        "age_range": "20-30",
        "clothing": "休闲连衣裙",
        "description": "亲和温暖，适合种草分享和美妆类内容",
        "preview_image_url": "https://randomuser.me/api/portraits/women/68.jpg",
        "preview_video_url": "",
        "supported_languages": ["zh"],
        "cost_per_minute": 0.0,
    },
    {
        "id": "a0000001-0001-0001-0001-000000000004",
        "name": "张大力",
        "provider": "builtin",
        "provider_avatar_id": "builtin-04",
        "gender": "male",
        "style": "casual",
        "age_range": "20-30",
        "clothing": "休闲运动装",
        "description": "阳光活力，适合年轻品牌和运动科技类内容",
        "preview_image_url": "https://randomuser.me/api/portraits/men/22.jpg",
        "preview_video_url": "",
        "supported_languages": ["zh"],
        "cost_per_minute": 0.0,
    },
    {
        "id": "a0000001-0001-0001-0001-000000000005",
        "name": "李思思",
        "provider": "builtin",
        "provider_avatar_id": "builtin-05",
        "gender": "female",
        "style": "friendly",
        "age_range": "20-30",
        "clothing": "简约针织衫",
        "description": "温柔知性，适合知识科普和生活类内容",
        "preview_image_url": "https://randomuser.me/api/portraits/women/33.jpg",
        "preview_video_url": "",
        "supported_languages": ["zh"],
        "cost_per_minute": 0.0,
    },
    {
        "id": "a0000001-0001-0001-0001-000000000006",
        "name": "赵一鸣",
        "provider": "builtin",
        "provider_avatar_id": "builtin-06",
        "gender": "male",
        "style": "luxury",
        "age_range": "30-40",
        "clothing": "高定西装",
        "description": "高端大气，适合奢侈品和高端房产类内容",
        "preview_image_url": "https://randomuser.me/api/portraits/men/75.jpg",
        "preview_video_url": "",
        "supported_languages": ["zh", "en"],
        "cost_per_minute": 0.0,
    },
    {
        "id": "a0000001-0001-0001-0001-000000000007",
        "name": "刘小雨",
        "provider": "builtin",
        "provider_avatar_id": "builtin-07",
        "gender": "female",
        "style": "casual",
        "age_range": "20-30",
        "clothing": "时尚卫衣",
        "description": "活力时尚，适合探店打卡和潮流资讯类内容",
        "preview_image_url": "https://randomuser.me/api/portraits/women/55.jpg",
        "preview_video_url": "",
        "supported_languages": ["zh"],
        "cost_per_minute": 0.0,
    },
    {
        "id": "a0000001-0001-0001-0001-000000000008",
        "name": "孙正阳",
        "provider": "builtin",
        "provider_avatar_id": "builtin-08",
        "gender": "male",
        "style": "professional",
        "age_range": "40-50",
        "clothing": "中式立领衫",
        "description": "儒雅权威，适合教育培训和医疗健康类内容",
        "preview_image_url": "https://randomuser.me/api/portraits/men/86.jpg",
        "preview_video_url": "",
        "supported_languages": ["zh"],
        "cost_per_minute": 0.0,
    },
]


class AvatarService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_avatars(
        self,
        provider: str | None = None,
        gender: str | None = None,
        style: str | None = None,
    ) -> list[Avatar]:
        stmt = select(AvatarORM).where(AvatarORM.is_active == True)
        if provider:
            stmt = stmt.where(AvatarORM.provider == provider)
        if gender:
            stmt = stmt.where(AvatarORM.gender == gender)
        if style:
            stmt = stmt.where(AvatarORM.style == style)
        stmt = stmt.order_by(AvatarORM.created_at.asc())
        result = await self.db.execute(stmt)
        rows = result.scalars().all()
        return [self._orm_to_pydantic(r) for r in rows]

    async def get_avatar(self, avatar_id: str) -> Avatar:
        result = await self.db.execute(
            select(AvatarORM).where(AvatarORM.id == avatar_id)
        )
        row = result.scalar_one_or_none()
        if not row:
            raise ValueError("Avatar not found")
        return self._orm_to_pydantic(row)

    async def create_avatar(self, request: AvatarCreateRequest) -> Avatar:
        avatar = AvatarORM(
            id=str(_uuid.uuid4()),
            name=request.name,
            provider=request.provider,
            provider_avatar_id=request.provider_avatar_id or "",
            gender=request.gender,
            style=request.style,
            age_range=request.age_range,
            clothing=request.clothing,
            description=request.description,
            preview_image_url=request.preview_image_url,
            preview_video_url=request.preview_video_url or "",
            supported_languages=request.supported_languages,
            is_active=True,
            is_custom=True,
            usage_count=0,
            cost_per_minute=request.cost_per_minute,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        self.db.add(avatar)
        await self.db.commit()
        await self.db.refresh(avatar)
        return self._orm_to_pydantic(avatar)

    async def delete_avatar(self, avatar_id: str) -> None:
        result = await self.db.execute(
            select(AvatarORM).where(AvatarORM.id == avatar_id)
        )
        avatar = result.scalar_one_or_none()
        if not avatar:
            raise ValueError("Avatar not found")
        await self.db.delete(avatar)
        await self.db.commit()

    async def create_video(self, request: AvatarVideoRequest) -> AvatarVideoResponse:
        raise NotImplementedError

    async def get_video_status(self, video_id: str) -> AvatarVideoResponse:
        raise NotImplementedError

    async def seed_demo_avatars(self) -> int:
        """Insert demo avatars if the table is empty. Returns count of inserted rows."""
        existing = await self.db.execute(
            select(func.count()).select_from(AvatarORM)
        )
        if (existing.scalar() or 0) > 0:
            return 0

        now = datetime.now(timezone.utc)
        count = 0
        for item in SEED_AVATARS:
            avatar = AvatarORM(
                id=item["id"],
                name=item["name"],
                provider=item["provider"],
                provider_avatar_id=item["provider_avatar_id"],
                gender=item["gender"],
                style=item["style"],
                age_range=item["age_range"],
                clothing=item["clothing"],
                description=item["description"],
                preview_image_url=item["preview_image_url"],
                preview_video_url=item["preview_video_url"],
                supported_languages=item["supported_languages"],
                cost_per_minute=item["cost_per_minute"],
                created_at=now,
                updated_at=now,
            )
            self.db.add(avatar)
            count += 1

        await self.db.commit()
        logger.info("Seeded %d demo avatars", count)
        return count

    @staticmethod
    def _orm_to_pydantic(orm: AvatarORM) -> Avatar:
        return Avatar(
            id=orm.id,
            name=orm.name,
            provider=orm.provider,
            provider_avatar_id=orm.provider_avatar_id,
            gender=orm.gender,
            style=orm.style,
            age_range=orm.age_range or "20-30",
            clothing=orm.clothing or "",
            description=orm.description or "",
            preview_image_url=orm.preview_image_url,
            preview_video_url=orm.preview_video_url or "",
            supported_languages=orm.supported_languages or [],
            is_active=orm.is_active if orm.is_active is not None else True,
            usage_count=orm.usage_count or 0,
            cost_per_minute=orm.cost_per_minute or 0.0,
            is_custom=orm.is_custom if orm.is_custom is not None else False,
            trained_by=orm.trained_by,
            training_status=orm.training_status,
        )
