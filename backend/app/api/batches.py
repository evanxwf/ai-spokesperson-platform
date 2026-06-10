"""
Batch job API routes.
See TECH_SPEC §7 and §11.1.
"""

from typing import Optional
from fastapi import APIRouter, Query

from app.models.batch import BatchJob, BatchJobCreate

router = APIRouter(tags=["batches"])


@router.post("/batches", response_model=BatchJob)
async def create_batch(batch: BatchJobCreate):
    raise NotImplementedError


@router.get("/batches", response_model=list[BatchJob])
async def list_batches(
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    raise NotImplementedError


@router.get("/batches/{batch_id}", response_model=BatchJob)
async def get_batch(batch_id: str):
    raise NotImplementedError


@router.post("/batches/{batch_id}/cancel")
async def cancel_batch(batch_id: str):
    raise NotImplementedError


@router.post("/batches/{batch_id}/retry")
async def retry_batch(batch_id: str):
    raise NotImplementedError
