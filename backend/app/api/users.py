from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import UserResponse, PointTransactionListResponse, PointTransactionItem
from app.middleware.auth_middleware import get_current_user
from app.models.db_models import User
from app.services import point_service

router = APIRouter(tags=["users"])


@router.get("/users/me", response_model=UserResponse)
async def get_me(user: User = Depends(get_current_user)):
    return UserResponse(
        id=user.id, phone=user.phone, nickname=user.nickname,
        points_balance=user.points_balance, role=user.role,
        created_at=user.created_at,
    )


@router.get("/users/me/point-transactions", response_model=PointTransactionListResponse)
async def get_my_transactions(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    items, total = await point_service.get_transactions(db, user.id, page, page_size)
    return PointTransactionListResponse(
        items=[
            PointTransactionItem(
                id=item.id, type=item.type, amount=item.amount,
                balance_after=item.balance_after, description=item.description,
                created_at=item.created_at,
            )
            for item in items
        ],
        total=total,
    )
