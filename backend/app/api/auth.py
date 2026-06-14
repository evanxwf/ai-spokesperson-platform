from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.config import settings
from app.models.user import RegisterRequest, LoginRequest, AuthResponse, UserResponse
from app.services import auth_service

router = APIRouter(tags=["auth"])


@router.post("/auth/register", response_model=AuthResponse)
async def register(body: RegisterRequest, db: AsyncSession = Depends(get_db)):
    existing = await auth_service.get_user_by_phone(db, body.phone)
    if existing:
        raise HTTPException(status_code=409, detail="手机号已注册")

    if len(body.phone) != 11 or not body.phone.isdigit():
        raise HTTPException(status_code=400, detail="手机号格式不正确")

    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="密码至少6位")

    user = await auth_service.register_user(db, body.phone, body.password, body.nickname)
    token = auth_service.create_access_token(user.id, user.role)
    return AuthResponse(
        token=token,
        user=UserResponse(
            id=user.id, phone=user.phone, nickname=user.nickname,
            points_balance=user.points_balance, role=user.role,
            created_at=user.created_at,
        ),
    )


@router.post("/auth/login", response_model=AuthResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await auth_service.authenticate_user(db, body.phone, body.password)
    if user is None:
        raise HTTPException(status_code=401, detail="手机号或密码错误")

    token = auth_service.create_access_token(user.id, user.role)
    return AuthResponse(
        token=token,
        user=UserResponse(
            id=user.id, phone=user.phone, nickname=user.nickname,
            points_balance=user.points_balance, role=user.role,
            created_at=user.created_at,
        ),
    )


@router.get("/auth/admin-login", response_model=AuthResponse)
async def admin_login(token: str, db: AsyncSession = Depends(get_db)):
    if token != settings.ADMIN_SECRET_TOKEN:
        raise HTTPException(status_code=403, detail="无效的管理员密钥")

    user = await auth_service.get_user_by_phone(db, "00000000000")
    if user is None:
        from app.services.auth_service import hash_password
        from app.models.db_models import User
        import uuid
        user = User(
            id=str(uuid.uuid4()),
            phone="00000000000",
            password_hash=hash_password("admin"),
            nickname="管理员",
            points_balance=0,
            role="admin",
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    jwt_token = auth_service.create_access_token(user.id, user.role)
    return AuthResponse(
        token=jwt_token,
        user=UserResponse(
            id=user.id, phone=user.phone, nickname=user.nickname,
            points_balance=user.points_balance, role=user.role,
            created_at=user.created_at,
        ),
    )
