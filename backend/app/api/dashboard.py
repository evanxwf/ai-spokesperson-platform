from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.middleware.auth_middleware import get_current_user
from app.models.db_models import User
from app.services import dashboard_service

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard/stats")
async def get_stats(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return aggregated dashboard statistics for the current user."""
    return await dashboard_service.get_stats(db, user.id)


@router.get("/dashboard/trend")
async def get_trend(
    days: int = Query(7, ge=1, le=30),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return completed-video counts per day for the last *days* days."""
    return await dashboard_service.get_trend(db, user.id, days)
