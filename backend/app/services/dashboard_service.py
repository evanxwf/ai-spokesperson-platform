"""Dashboard service — aggregated stats and trend data for the dashboard UI."""
import logging
from datetime import datetime, timezone, timedelta

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.db_models import VideoJob as VideoJobORM
from app.models.db_models import Asset as AssetORM
from app.models.db_models import Avatar as AvatarORM
from app.models.db_models import VideoTemplate as TemplateORM

logger = logging.getLogger("ai-spokesperson")

# Statuses that count toward activeTaskCount
_ACTIVE_STATUSES = {
    "queued",
    "script_generating",
    "tts_synthesizing",
    "avatar_rendering",
    "subtitle_generating",
    "video_composing",
    "retrying",
}


async def get_stats(db: AsyncSession, user_id: str) -> dict:
    """Return aggregated dashboard statistics for *user_id*."""
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    # Last month boundaries
    if month_start.month == 1:
        last_month_start = month_start.replace(year=month_start.year - 1, month=12)
    else:
        last_month_start = month_start.replace(month=month_start.month - 1)

    # ── monthlyVideos ──
    monthly_videos = await _count(
        db, VideoJobORM,
        VideoJobORM.user_id == user_id,
        VideoJobORM.status == "completed",
        VideoJobORM.completed_at >= month_start,
    )

    # ── last month count (for trend) ──
    last_month_count = await _count(
        db, VideoJobORM,
        VideoJobORM.user_id == user_id,
        VideoJobORM.status == "completed",
        VideoJobORM.completed_at >= last_month_start,
        VideoJobORM.completed_at < month_start,
    )

    if last_month_count > 0:
        monthly_trend = round(
            ((monthly_videos - last_month_count) / last_month_count) * 100, 1
        )
    elif monthly_videos > 0:
        monthly_trend = 100.0
    else:
        monthly_trend = 0.0

    # ── activeTaskCount ──
    active_count = await _count(
        db, VideoJobORM,
        VideoJobORM.user_id == user_id,
        VideoJobORM.status.in_(_ACTIVE_STATUSES),
    )

    # ── pendingTaskCount ──
    pending_count = await _count(
        db, VideoJobORM,
        VideoJobORM.user_id == user_id,
        VideoJobORM.status == "pending",
    )

    # ── avatarCount (shared catalog, no user filter) ──
    avatar_count = await _count(
        db, AvatarORM,
        AvatarORM.is_active == True,
    )

    # ── assetCount ──
    asset_count = await _count(
        db, AssetORM,
        AssetORM.user_id == user_id,
    )

    # ── templateCount (shared catalog, no user filter) ──
    template_count = await _count(
        db, TemplateORM,
        TemplateORM.is_active == True,
    )

    return {
        "monthlyVideos": monthly_videos,
        "monthlyTrend": monthly_trend,
        "activeTaskCount": active_count,
        "pendingTaskCount": pending_count,
        "avatarCount": avatar_count,
        "assetCount": asset_count,
        "templateCount": template_count,
    }


async def get_trend(db: AsyncSession, user_id: str, days: int = 7) -> list:
    """Return completed-video counts per day for the last *days* days.

    Returns a list of ``{"date": "MM/DD", "count": N}`` dicts, newest last.
    """
    now = datetime.now(timezone.utc)
    start = (now - timedelta(days=days - 1)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )

    rows = await db.execute(
        select(
            func.date(VideoJobORM.completed_at).label("date"),
            func.count().label("count"),
        )
        .where(VideoJobORM.user_id == user_id)
        .where(VideoJobORM.status == "completed")
        .where(VideoJobORM.completed_at >= start)
        .where(VideoJobORM.completed_at < now)
        .group_by(func.date(VideoJobORM.completed_at))
        .order_by(func.date(VideoJobORM.completed_at))
    )
    db_rows = rows.all()

    count_by_date = {str(r.date): r.count for r in db_rows}

    trend = []
    for i in range(days):
        day = start + timedelta(days=i)
        trend.append({
            "date": day.strftime("%m/%d"),
            "count": count_by_date.get(str(day.date()), 0),
        })

    logger.debug(
        "get_trend user=%s days=%s -> %s", user_id, days, trend
    )
    return trend


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

async def _count(db: AsyncSession, model, *filters) -> int:
    """Execute ``SELECT count(*) FROM model WHERE ...`` and return the scalar."""
    stmt = select(func.count()).select_from(model)
    if filters:
        stmt = stmt.where(*filters)
    result = await db.execute(stmt)
    return result.scalar() or 0
