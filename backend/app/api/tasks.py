"""Task center API routes — unified VideoJob listing."""
import logging

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse

from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.task import TaskListResult, TaskDetail
from app.services.task_service import TaskService

logger = logging.getLogger("ai-spokesperson")

router = APIRouter(tags=["tasks"])


@router.get("/tasks", response_model=TaskListResult)
async def list_tasks(
    status: str = Query(None, description="Status filter: all/pending/processing/completed/failed"),
    type: str = Query(None, description="Type filter: all/single/batch"),
    search: str = Query(None, description="Search by product name"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    sort: str = Query("created_at_desc"),
    db: AsyncSession = Depends(get_db),
):
    """List all video tasks across batches with filtering and pagination."""
    svc = TaskService(db)
    return await svc.list_tasks(
        status=status, type=type, search=search,
        page=page, limit=limit, sort=sort,
    )


@router.get("/tasks/{task_id}", response_model=TaskDetail)
async def get_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Get a single task with full detail."""
    svc = TaskService(db)
    try:
        return await svc.get_task(task_id)
    except ValueError:
        return JSONResponse({"detail": "Task not found"}, status_code=404)


@router.post("/tasks/{task_id}/retry")
async def retry_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Retry a failed task."""
    svc = TaskService(db)
    try:
        await svc.retry_task(task_id)
        return {"status": "retrying", "id": task_id}
    except ValueError as e:
        return JSONResponse({"detail": str(e)}, status_code=400)


@router.post("/tasks/{task_id}/cancel")
async def cancel_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Cancel a pending or processing task."""
    svc = TaskService(db)
    try:
        await svc.cancel_task(task_id)
        return {"status": "cancelled", "id": task_id}
    except ValueError as e:
        return JSONResponse({"detail": str(e)}, status_code=400)


@router.get("/tasks/{task_id}/download")
async def download_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Get download URL for a completed task's video."""
    svc = TaskService(db)
    try:
        task = await svc.get_task(task_id)
        if not task.final_video_url:
            return JSONResponse({"detail": "Video not ready for download"}, status_code=404)
        return {"download_url": task.final_video_url, "filename": f"{task.name}.mp4"}
    except ValueError:
        return JSONResponse({"detail": "Task not found"}, status_code=404)
