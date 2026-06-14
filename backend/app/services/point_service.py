"""
Point service: balance, recharge, consume, refund, transaction history.
"""
import logging
import uuid
from typing import List, Tuple

from sqlalchemy import select, func, update
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.models.db_models import User, PointTransaction, AdminOperationLog


POINTS_PER_VIDEO = 5


async def get_balance(db: AsyncSession, user_id: str) -> int:
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="用户不存在")
    return user.points_balance


async def recharge(
    db: AsyncSession,
    user_id: str,
    amount: int,
    admin_id: str,
    reason: str,
) -> int:
    if amount <= 0:
        raise HTTPException(status_code=400, detail="充值金额必须大于0")

    result = await db.execute(
        update(User)
        .where(User.id == user_id)
        .values(points_balance=User.points_balance + amount)
        .returning(User.points_balance)
    )
    row = result.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="用户不存在")

    new_balance = row[0]

    tx = PointTransaction(
        id=str(uuid.uuid4()),
        user_id=user_id,
        type="recharge",
        amount=amount,
        balance_after=new_balance,
        reference_type="admin_recharge",
        description=reason,
    )
    admin_log = AdminOperationLog(
        id=str(uuid.uuid4()),
        admin_id=admin_id,
        target_user_id=user_id,
        operation_type="recharge",
        amount=amount,
        balance_after=new_balance,
        reason=reason,
    )

    db.add(tx)
    db.add(admin_log)
    await db.commit()

    return new_balance


async def consume(db: AsyncSession, user_id: str, video_job_id: str) -> None:
    result = await db.execute(
        update(User)
        .where(User.id == user_id)
        .where(User.points_balance >= POINTS_PER_VIDEO)
        .values(points_balance=User.points_balance - POINTS_PER_VIDEO)
        .returning(User.points_balance)
    )
    row = result.fetchone()
    if row is None:
        user = await db.get(User, user_id)
        if user is None:
            raise HTTPException(status_code=404, detail="用户不存在")
        raise HTTPException(status_code=402, detail="积分不足")

    new_balance = row[0]

    tx = PointTransaction(
        id=str(uuid.uuid4()),
        user_id=user_id,
        type="consume",
        amount=-POINTS_PER_VIDEO,
        balance_after=new_balance,
        reference_type="video_job",
        reference_id=video_job_id,
        description="视频生成消耗",
    )
    db.add(tx)
    await db.commit()


async def refund(db: AsyncSession, user_id: str, video_job_id: str) -> None:
    result = await db.execute(
        update(User)
        .where(User.id == user_id)
        .values(points_balance=User.points_balance + POINTS_PER_VIDEO)
        .returning(User.points_balance)
    )
    row = result.fetchone()
    if row is None:
        logging.getLogger("ai-spokesperson").warning(
            "Refund failed - user %s not found for job %s", user_id, video_job_id
        )
        return

    new_balance = row[0]

    tx = PointTransaction(
        id=str(uuid.uuid4()),
        user_id=user_id,
        type="refund",
        amount=POINTS_PER_VIDEO,
        balance_after=new_balance,
        reference_type="video_job",
        reference_id=video_job_id,
        description="视频生成失败，自动退款",
    )
    db.add(tx)
    await db.commit()


async def get_transactions(
    db: AsyncSession, user_id: str, page: int = 1, page_size: int = 20
) -> Tuple[List[PointTransaction], int]:
    offset = (page - 1) * page_size

    count_query = select(func.count()).select_from(PointTransaction).where(
        PointTransaction.user_id == user_id
    )
    total_result = await db.execute(count_query)
    total = total_result.scalar()

    query = (
        select(PointTransaction)
        .where(PointTransaction.user_id == user_id)
        .order_by(PointTransaction.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    result = await db.execute(query)
    items = result.scalars().all()

    return items, total


async def search_users_by_phone(db: AsyncSession, query: str) -> List[User]:
    stmt = (
        select(User)
        .where(User.phone.contains(query))
        .limit(10)
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


async def get_admin_recharge_logs(
    db: AsyncSession, page: int = 1, page_size: int = 20
) -> Tuple[List[tuple[AdminOperationLog, str, str | None]], int]:
    offset = (page - 1) * page_size

    count_query = select(func.count()).select_from(AdminOperationLog)
    total_result = await db.execute(count_query)
    total = total_result.scalar()

    query = (
        select(AdminOperationLog, User.phone, User.nickname)
        .join(User, AdminOperationLog.target_user_id == User.id)
        .order_by(AdminOperationLog.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    result = await db.execute(query)
    items = result.all()

    return items, total
