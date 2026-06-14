"""Task service — unified VideoJob queries across batches."""
import logging
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.db_models import VideoJob as VideoJobORM
from app.models.db_models import BatchJob as BatchJobORM
from app.models.task import TaskItem, TaskListResult, TaskDetail
from app.services import point_service

logger = logging.getLogger("ai-spokesperson")
_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"

# Status groups for filtering
_PROCESSING_STATUSES = {
    "queued", "script_generating", "tts_synthesizing",
    "avatar_rendering", "subtitle_generating", "video_composing", "retrying",
}
_FAILED_STATUSES = {"failed", "cancelled"}


class TaskService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_tasks(
        self,
        user_id: Optional[str] = None,
        status: Optional[str] = None,
        type: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        limit: int = 20,
        sort: str = "created_at_desc",
    ) -> TaskListResult:
        uid = user_id or _DEFAULT_USER_ID

        base = select(
            VideoJobORM,
            BatchJobORM.name.label("batch_name"),
        ).outerjoin(
            BatchJobORM, VideoJobORM.batch_id == BatchJobORM.id
        ).where(VideoJobORM.user_id == uid)

        # Status filter
        if status and status != "all":
            if status == "processing":
                base = base.where(VideoJobORM.status.in_(_PROCESSING_STATUSES))
            elif status == "failed":
                base = base.where(VideoJobORM.status.in_(_FAILED_STATUSES))
            else:
                base = base.where(VideoJobORM.status == status)

        # Type filter
        if type == "single":
            base = base.where(VideoJobORM.batch_id.is_(None))
        elif type == "batch":
            base = base.where(VideoJobORM.batch_id.isnot(None))

        # Search filter: match against product_name in script_config
        if search:
            base = base.where(
                VideoJobORM.script_config["product_name"].astext.ilike(f"%{search}%")
            )

        # Count total
        count_subq = base.subquery()
        count_q = select(func.count()).select_from(count_subq)
        total = (await self.db.execute(count_q)).scalar() or 0

        # Sort
        if sort == "created_at_asc":
            base = base.order_by(VideoJobORM.created_at.asc())
        else:
            base = base.order_by(VideoJobORM.created_at.desc())

        base = base.offset((page - 1) * limit).limit(limit)
        result = await self.db.execute(base)
        rows = result.all()

        items = [self._row_to_task_item(row, row.batch_name) for row in rows]
        return TaskListResult(items=items, total=total, page=page, limit=limit)

    async def get_task(self, task_id: str) -> TaskDetail:
        result = await self.db.execute(
            select(VideoJobORM, BatchJobORM.name.label("batch_name"))
            .outerjoin(BatchJobORM, VideoJobORM.batch_id == BatchJobORM.id)
            .where(VideoJobORM.id == task_id)
        )
        row = result.one_or_none()
        if not row:
            raise ValueError("Task not found")

        vj = row[0]
        batch_name = row.batch_name
        return TaskDetail(
            id=vj.id,
            name=self._derive_name(vj),
            type="batch" if vj.batch_id else "single",
            batch_id=vj.batch_id,
            batch_name=batch_name,
            status=vj.status,
            progress=vj.progress or 0.0,
            error_message=vj.error_message,
            final_video_url=vj.final_video_url,
            cover_image_url=vj.cover_image_url,
            audio_url=vj.audio_url,
            avatar_video_url=vj.avatar_video_url,
            subtitle_url=vj.subtitle_url,
            cost_total=vj.cost_total or 0.0,
            latency_ms=vj.latency_ms,
            script_config=vj.script_config or {},
            script_result=vj.script_result,
            tts_config=vj.tts_config or {},
            avatar_config=vj.avatar_config or {},
            template_config=vj.template_config or {},
            retry_count=vj.retry_count or 0,
            created_at=vj.created_at,
            updated_at=vj.updated_at,
            completed_at=vj.completed_at,
        )

    async def retry_task(self, task_id: str) -> None:
        result = await self.db.execute(
            select(VideoJobORM).where(VideoJobORM.id == task_id)
        )
        vj = result.scalar_one_or_none()
        if not vj:
            raise ValueError("Task not found")
        if vj.status not in _FAILED_STATUSES:
            raise ValueError("Only failed tasks can be retried")
        vj.status = "pending"
        vj.retry_count = (vj.retry_count or 0) + 1
        vj.error_message = None
        vj.updated_at = datetime.now(timezone.utc)
        await self.db.commit()

    async def cancel_task(self, task_id: str) -> None:
        result = await self.db.execute(
            select(VideoJobORM).where(VideoJobORM.id == task_id)
        )
        vj = result.scalar_one_or_none()
        if not vj:
            raise ValueError("Task not found")
        if vj.status in ("completed", "failed", "cancelled"):
            raise ValueError("Task is already in a terminal state")
        # Refund points before cancelling
        if vj.user_id:
            await point_service.refund(self.db, vj.user_id, task_id)
        vj.status = "cancelled"
        vj.updated_at = datetime.now(timezone.utc)
        await self.db.commit()

    async def seed_demo_data(self, user_id: Optional[str] = None) -> int:
        """Insert demo VideoJob rows if the table is empty. Returns count of inserted rows."""
        uid = user_id or _DEFAULT_USER_ID
        existing = await self.db.execute(
            select(func.count()).select_from(VideoJobORM)
        )
        if (existing.scalar() or 0) > 0:
            return 0

        import uuid as _uuid

        # Ensure the demo-data owner exists; video_jobs / batch_jobs FK to users.id.
        # Uses a random, unknowable password hash (token-only account), matching
        # the admin-login pattern in app/api/auth.py.
        from app.models.db_models import User as UserORM
        from app.services import auth_service
        owner = await self.db.get(UserORM, uid)
        if owner is None:
            self.db.add(UserORM(
                id=uid,
                phone="00000000001",
                password_hash=auth_service.hash_password(str(_uuid.uuid4())),
                nickname="演示用户",
                points_balance=100000,
                role="admin",
            ))
            await self.db.flush()

        now = datetime.now(timezone.utc)

        demo_jobs = [
            {"name": "火锅双人套餐推广", "status": "completed", "progress": 100, "type": "single", "delay": 0},
            {"name": "618家电专场-空调", "status": "completed", "progress": 100, "type": "batch", "delay": 1},
            {"name": "新品奶茶上市", "status": "completed", "progress": 100, "type": "single", "delay": 2},
            {"name": "美容仪使用教程", "status": "video_composing", "progress": 75, "type": "single", "delay": 3},
            {"name": "618家电专场-冰箱", "status": "video_composing", "progress": 45, "type": "batch", "delay": 4},
            {"name": "房产中介获客视频", "status": "video_composing", "progress": 20, "type": "single", "delay": 5},
            {"name": "618家电专场-洗衣机", "status": "pending", "progress": 0, "type": "batch", "delay": 6},
            {"name": "生鲜配送周卡", "status": "pending", "progress": 0, "type": "single", "delay": 7},
            {"name": "英语培训体验课", "status": "pending", "progress": 0, "type": "single", "delay": 8},
            {"name": "二手车评估服务", "status": "pending", "progress": 0, "type": "single", "delay": 9},
            {"name": "618家电专场-烤箱", "status": "failed", "progress": 30, "type": "batch", "delay": 10, "error": "TTS service timeout after 30s"},
            {"name": "瑜伽私教课推广", "status": "failed", "progress": 60, "type": "single", "delay": 11, "error": "Avatar rendering failed: invalid pose data"},
            {"name": "进口红酒品鉴", "status": "completed", "progress": 100, "type": "single", "delay": 12},
            {"name": "儿童编程夏令营", "status": "completed", "progress": 100, "type": "single", "delay": 13},
            {"name": "保险产品对比", "status": "completed", "progress": 100, "type": "batch", "delay": 14},
            {"name": "婚礼策划套餐", "status": "completed", "progress": 100, "type": "single", "delay": 15},
            {"name": "企业财税服务", "status": "completed", "progress": 100, "type": "batch", "delay": 16},
            {"name": "室内设计咨询", "status": "pending", "progress": 0, "type": "single", "delay": 17},
            {"name": "汽车保养套餐", "status": "completed", "progress": 100, "type": "single", "delay": 18},
            {"name": "家电清洗服务", "status": "video_composing", "progress": 55, "type": "single", "delay": 19},
        ]

        count = 0
        for item in demo_jobs:
            vid = str(_uuid.uuid4())
            batch_id = str(_uuid.uuid4()) if item["type"] == "batch" else None
            batch_name = "618家电专场" if item["type"] == "batch" and "618" in item["name"] else f"批量#{count}"

            vj = VideoJobORM(
                id=vid,
                user_id=uid,
                batch_id=batch_id,
                status=item["status"],
                progress=item["progress"],
                priority=5,
                script_config={"product_name": item["name"], "industry": "通用", "style": "种草型", "duration": 30},
                tts_config={"voice_id": "default", "speed": 1.0},
                avatar_config={"avatar_id": "default", "pose": "default"},
                template_config={"background": "default", "layout": "vertical"},
                script_result={"title": item["name"], "hook": "", "body": "", "cta": ""},
                error_message=item.get("error"),
                final_video_url="/mock/video.mp4" if item["status"] == "completed" else None,
                cover_image_url="/mock/cover.jpg",
                cost_total=round(0.01 + (item["delay"] * 0.005), 2),
                latency_ms=120000 + (item["delay"] * 30000),
                created_at=datetime.fromtimestamp(
                    now.timestamp() - (20 - item["delay"]) * 3600, tz=timezone.utc
                ),
                completed_at=datetime.fromtimestamp(
                    now.timestamp() - (20 - item["delay"]) * 3600 + 180000, tz=timezone.utc
                ) if item["status"] == "completed" else None,
            )
            self.db.add(vj)
            count += 1

            # Create parent BatchJob for batch-type tasks
            if batch_id:
                batch = BatchJobORM(
                    id=batch_id,
                    name=batch_name,
                    status="completed" if item["status"] == "completed" else item["status"],
                    user_id=uid,
                    source_file="/mock/source.xlsx",
                    source_data=[],
                    field_mapping={},
                    default_config={},
                    total_jobs=5,
                    completed_jobs=5 if item["status"] == "completed" else 0,
                    failed_jobs=1 if item["status"] == "failed" else 0,
                    created_at=datetime.fromtimestamp(
                        now.timestamp() - (20 - item["delay"]) * 3600, tz=timezone.utc
                    ),
                    updated_at=now,
                )
                self.db.add(batch)

        await self.db.commit()
        logger.info("Seeded %d demo video jobs", count)
        return count

    @staticmethod
    def _derive_name(vj: VideoJobORM) -> str:
        sc = vj.script_config or {}
        return sc.get("product_name") or "未命名任务"

    @staticmethod
    def _row_to_task_item(row, batch_name: Optional[str]) -> TaskItem:
        vj = row[0] if hasattr(row, '__getitem__') else row
        return TaskItem(
            id=vj.id,
            name=TaskService._derive_name(vj),
            type="batch" if vj.batch_id else "single",
            batch_id=vj.batch_id,
            batch_name=batch_name,
            status=vj.status,
            progress=vj.progress or 0.0,
            error_message=vj.error_message,
            final_video_url=vj.final_video_url,
            cover_image_url=vj.cover_image_url,
            audio_url=vj.audio_url,
            cost_total=vj.cost_total or 0.0,
            latency_ms=vj.latency_ms,
            created_at=vj.created_at,
            completed_at=vj.completed_at,
        )
