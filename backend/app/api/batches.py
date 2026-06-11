"""Batch job API routes."""
import logging

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.batch import (
    BatchJob,
    BatchJobCreate,
    FileParseResult,
)
from app.services.batch_service import BatchService

logger = logging.getLogger("ai-spokesperson")

router = APIRouter(tags=["batches"])


@router.post("/batches/upload", response_model=FileParseResult)
async def upload_file(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """Upload and parse an Excel/CSV file. Returns columns + preview rows."""
    if not file.filename:
        return JSONResponse({"detail": "No file provided"}, status_code=400)
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ("csv", "xlsx", "xls"):
        return JSONResponse(
            {"detail": "Unsupported file type. Use .csv, .xlsx, or .xls"},
            status_code=400,
        )
    content = await file.read()
    svc = BatchService(db)
    return await svc.parse_file(content, file.filename)


@router.post("/batches", response_model=BatchJob)
async def create_batch(
    batch: BatchJobCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a batch job from parsed data with field mapping and config."""
    svc = BatchService(db)
    try:
        return await svc.create(batch)
    except Exception:
        logger.exception("Batch creation failed")
        return JSONResponse({"detail": "Batch creation failed"}, status_code=500)


@router.get("/batches", response_model=dict)
async def list_batches(
    status: str = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """List batch jobs with optional status filter."""
    svc = BatchService(db)
    items, total = await svc.list_batches(status=status, page=page, limit=limit)
    return {"items": items, "total": total}


@router.get("/batches/{batch_id}", response_model=BatchJob)
async def get_batch(batch_id: str, db: AsyncSession = Depends(get_db)):
    """Get a single batch job."""
    svc = BatchService(db)
    try:
        return await svc.get(batch_id)
    except ValueError:
        return JSONResponse({"detail": "Batch not found"}, status_code=404)


@router.post("/batches/{batch_id}/cancel")
async def cancel_batch(batch_id: str, db: AsyncSession = Depends(get_db)):
    """Cancel a batch and all its pending/queued jobs."""
    svc = BatchService(db)
    try:
        await svc.cancel(batch_id)
        return {"status": "cancelled", "id": batch_id}
    except ValueError:
        return JSONResponse({"detail": "Batch not found"}, status_code=404)


@router.post("/batches/{batch_id}/retry")
async def retry_batch(batch_id: str, db: AsyncSession = Depends(get_db)):
    """Retry all failed jobs in a batch."""
    svc = BatchService(db)
    try:
        await svc.retry(batch_id)
        return {"status": "retrying", "id": batch_id}
    except ValueError:
        return JSONResponse({"detail": "Batch not found"}, status_code=404)
