"""Batch job service — file parsing, batch CRUD, field mapping."""
import io
import uuid
import logging
from datetime import datetime, timezone
from typing import Optional

import pandas as pd
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.batch import (
    BatchJob,
    BatchJobCreate,
    FileParseResult,
    VideoJobStatus,
)
from app.models.db_models import BatchJob as BatchJobORM
from app.models.db_models import VideoJob as VideoJobORM

logger = logging.getLogger("ai-spokesperson")
_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"


class BatchService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def parse_file(self, content: bytes, file_name: str) -> FileParseResult:
        """Parse uploaded Excel/CSV file, return columns + preview rows."""
        if file_name.lower().endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content))
        else:
            df = pd.read_excel(io.BytesIO(content), engine="openpyxl")

        columns = [str(c) for c in df.columns.tolist()]
        preview = df.head(5).fillna("").to_dict(orient="records")
        preview_rows = [
            {str(k): str(v) if not isinstance(v, str) else v for k, v in row.items()}
            for row in preview
        ]
        return FileParseResult(
            columns=columns,
            preview_rows=preview_rows,
            row_count=len(df),
            file_name=file_name,
        )

    async def create(
        self, request: BatchJobCreate, user_id: str = None
    ) -> BatchJob:
        """Create a batch job with individual video jobs from parsed data."""
        uid = user_id or _DEFAULT_USER_ID
        batch_id = str(uuid.uuid4())

        now = datetime.now(timezone.utc)
        total_jobs = len(request.source_data)

        db_batch = BatchJobORM(
            id=batch_id,
            name=request.name,
            status=VideoJobStatus.PENDING.value,
            user_id=uid,
            source_file=request.source_file,
            source_data=request.source_data,
            field_mapping=request.field_mapping or {},
            default_config=request.default_config or {},
            total_jobs=total_jobs,
            created_at=now,
            updated_at=now,
        )
        self.db.add(db_batch)

        for row in request.source_data:
            vid = str(uuid.uuid4())
            script_config = self._build_script_config(
                row, request.field_mapping, request.default_config
            )
            db_video = VideoJobORM(
                id=vid,
                batch_id=batch_id,
                user_id=uid,
                status=VideoJobStatus.PENDING.value,
                priority=5,
                script_config=script_config,
                tts_config=request.default_config.get("tts_config", {}),
                avatar_config=request.default_config.get("avatar_config", {}),
                template_config=request.default_config.get("template_config", {}),
                created_at=now,
                updated_at=now,
            )
            self.db.add(db_video)

        await self.db.commit()
        await self.db.refresh(db_batch)

        return self._orm_to_batch_response(db_batch)

    async def list_batches(
        self, user_id: str = None, status: str = None, page: int = 1, limit: int = 20
    ) -> tuple[list[BatchJob], int]:
        """List batches for a user, with optional status filter and pagination."""
        uid = user_id or _DEFAULT_USER_ID
        base = select(BatchJobORM).where(BatchJobORM.user_id == uid)
        if status:
            base = base.where(BatchJobORM.status == status)

        count_q = select(func.count()).select_from(base.subquery())
        total = (await self.db.execute(count_q)).scalar() or 0

        query = (
            base.order_by(BatchJobORM.created_at.desc())
            .offset((page - 1) * limit)
            .limit(limit)
        )
        rows = (await self.db.execute(query)).scalars().all()
        return [self._orm_to_batch_response(r) for r in rows], total

    async def get(self, batch_id: str) -> BatchJob:
        """Get a single batch with its video jobs."""
        result = await self.db.execute(
            select(BatchJobORM).where(BatchJobORM.id == batch_id)
        )
        row = result.scalar_one_or_none()
        if not row:
            raise ValueError("Batch not found")
        return self._orm_to_batch_response(row)

    async def cancel(self, batch_id: str) -> None:
        """Cancel a batch and all its pending/queued video jobs."""
        result = await self.db.execute(
            select(BatchJobORM).where(BatchJobORM.id == batch_id)
        )
        batch = result.scalar_one_or_none()
        if not batch:
            raise ValueError("Batch not found")
        batch.status = VideoJobStatus.CANCELLED.value
        batch.updated_at = datetime.now(timezone.utc)
        terminal = {"completed", "failed", "cancelled"}
        vj_result = await self.db.execute(
            select(VideoJobORM).where(VideoJobORM.batch_id == batch_id)
        )
        for vj in vj_result.scalars().all():
            if vj.status not in terminal:
                vj.status = VideoJobStatus.CANCELLED.value
        await self.db.commit()

    async def retry(self, batch_id: str) -> None:
        """Retry all failed video jobs in a batch."""
        result = await self.db.execute(
            select(BatchJobORM).where(BatchJobORM.id == batch_id)
        )
        batch = result.scalar_one_or_none()
        if not batch:
            raise ValueError("Batch not found")
        retried = 0
        vj_result = await self.db.execute(
            select(VideoJobORM).where(VideoJobORM.batch_id == batch_id)
        )
        for vj in vj_result.scalars().all():
            if vj.status == VideoJobStatus.FAILED.value:
                vj.status = VideoJobStatus.PENDING.value
                vj.retry_count = (vj.retry_count or 0) + 1
                vj.error_message = None
                retried += 1
        if retried > 0:
            batch.status = VideoJobStatus.PENDING.value
            batch.failed_jobs = max(0, (batch.failed_jobs or 0) - retried)
            batch.updated_at = datetime.now(timezone.utc)
        await self.db.commit()

    def _build_script_config(self, row: dict, field_mapping: dict, default_config: dict) -> dict:
        """Map parsed row data to script generation config using field mapping."""
        mapped = {}
        for target_field, source_column in (field_mapping or {}).items():
            if source_column in row:
                mapped[target_field] = row[source_column]
        return {
            "product_name": mapped.get("product_name", row.get("商品名称", "")),
            "selling_points": mapped.get("selling_points", row.get("商品描述", "")),
            "promotion": mapped.get("promotion", row.get("促销信息", "")),
            "industry": default_config.get("industry", "餐饮美食"),
            "style": default_config.get("style", "种草型"),
            "duration": default_config.get("duration", 30),
        }

    @staticmethod
    def _orm_to_batch_response(row: BatchJobORM) -> BatchJob:
        return BatchJob(
            id=row.id,
            name=row.name,
            status=VideoJobStatus(row.status),
            user_id=row.user_id,
            workspace_id=row.workspace_id,
            source_file=row.source_file or "",
            source_data=row.source_data or [],
            field_mapping=row.field_mapping or {},
            default_config=row.default_config or {},
            total_jobs=row.total_jobs or 0,
            completed_jobs=row.completed_jobs or 0,
            failed_jobs=row.failed_jobs or 0,
            processing_jobs=row.processing_jobs or 0,
            total_cost=row.total_cost or 0.0,
            started_at=row.started_at,
            completed_at=row.completed_at,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )
