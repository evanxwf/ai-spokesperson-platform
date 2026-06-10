"""
Batch job service.
Manages bulk video generation jobs and sub-tasks.
See TECH_SPEC §7 batch task scheduling system.
"""

from app.models.batch import BatchJob, BatchJobCreate


class BatchService:
    async def create(self, batch: BatchJobCreate, user_id: str) -> BatchJob:
        raise NotImplementedError

    async def list_batches(
        self, user_id: str, status: str | None = None, page: int = 1, limit: int = 20
    ) -> list[BatchJob]:
        raise NotImplementedError

    async def get(self, batch_id: str) -> BatchJob:
        raise NotImplementedError

    async def cancel(self, batch_id: str) -> None:
        raise NotImplementedError

    async def retry(self, batch_id: str) -> None:
        raise NotImplementedError
