from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import (
    RechargeRequest, RechargeResponse,
    RechargeLogListResponse, RechargeLogItem,
    UserSearchItem,
)
from app.middleware.auth_middleware import require_admin
from app.models.db_models import User
from app.services import point_service

router = APIRouter(tags=["admin"])


@router.get("/admin/users/search", response_model=list[UserSearchItem])
async def search_users(
    q: str = Query(min_length=1),
    user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    users = await point_service.search_users_by_phone(db, q)
    return [
        UserSearchItem(
            id=u.id, phone=u.phone, nickname=u.nickname,
            points_balance=u.points_balance,
        )
        for u in users
    ]


@router.post("/admin/points/recharge", response_model=RechargeResponse)
async def recharge_points(
    body: RechargeRequest,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    new_balance = await point_service.recharge(
        db, body.user_id, body.amount, admin.id, body.reason
    )
    return RechargeResponse(user_id=body.user_id, new_balance=new_balance)


@router.get("/admin/recharge-logs", response_model=RechargeLogListResponse)
async def get_recharge_logs(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    items, total = await point_service.get_admin_recharge_logs(db, page, page_size)
    return RechargeLogListResponse(
        items=[
            RechargeLogItem(
                id=item[0].id, admin_id=item[0].admin_id,
                target_user_id=item[0].target_user_id,
                target_user_phone=item[1],
                target_user_nickname=item[2],
                amount=item[0].amount,
                balance_after=item[0].balance_after,
                reason=item[0].reason,
                created_at=item[0].created_at,
            )
            for item in items
        ],
        total=total,
    )
