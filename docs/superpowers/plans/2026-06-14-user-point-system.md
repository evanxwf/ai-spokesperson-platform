# User Point System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build user auth (phone+password) + point system (recharge/consume/refund) + admin recharge UI.

**Architecture:** FastAPI backend with JWT auth middleware, PostgreSQL with SQLAlchemy async ORM, React frontend with AuthGuard wrapping protected routes. Points balance cached on `users` table, every mutation writes a `point_transactions` row in the same DB transaction.

**Tech Stack:** FastAPI, SQLAlchemy 2.0 async, python-jose (JWT), passlib (bcrypt), React 19 + TypeScript, shadcn/ui components

---

### Task 1: Install backend dependencies

**Files:**
- Modify: `backend/requirements.txt`
- Modify: `backend/pyproject.toml`

- [ ] **Step 1: Add python-jose and passlib to requirements.txt**

Add to `backend/requirements.txt`:
```
# Auth
python-jose[cryptography]==3.3.*
passlib[bcrypt]==1.7.*
```

- [ ] **Step 2: Install the new dependencies**

```bash
cd backend && pip install python-jose[cryptography]==3.3.* passlib[bcrypt]==1.7.*
```

- [ ] **Step 3: Commit**

```bash
git add backend/requirements.txt && git commit -m "chore: add auth dependencies (python-jose, passlib)"
```

---

### Task 2: Add ADMIN_SECRET_TOKEN to config

**Files:**
- Modify: `backend/app/config.py`

- [ ] **Step 1: Add ADMIN_SECRET_TOKEN setting**

In `backend/app/config.py` Settings class, add after `SECRET_KEY`:

```python
    # --- Admin ---
    ADMIN_SECRET_TOKEN: str = "dev-admin-token-16ch"
```

The default value is a placeholder; in production, set it via `ADMIN_SECRET_TOKEN` env var.

- [ ] **Step 2: Commit**

```bash
git add backend/app/config.py && git commit -m "feat: add ADMIN_SECRET_TOKEN config for admin passwordless login"
```

---

### Task 3: Extend User ORM model and add new ORM models

**Files:**
- Modify: `backend/app/models/db_models.py`

- [ ] **Step 1: Replace the existing User model**

Replace the current `User` class in `db_models.py` (lines 41-47):

```python
class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    phone = Column(String(11), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    nickname = Column(String(50))
    points_balance = Column(Integer, nullable=False, default=0)
    role = Column(String(10), nullable=False, default='user')

    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint("role IN ('user','admin')", name="ck_users_role"),
    )
```

- [ ] **Step 2: Add PointTransaction and AdminOperationLog models**

Add after the User class, before the Workspace class:

```python
class PointTransaction(Base):
    __tablename__ = "point_transactions"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    type = Column(String(10), nullable=False)
    amount = Column(Integer, nullable=False)
    balance_after = Column(Integer, nullable=False)
    reference_type = Column(String(20))
    reference_id = Column(UUID(as_uuid=False))
    description = Column(String(200))

    created_at = Column(DateTime(timezone=True), default=_now)

    __table_args__ = (
        CheckConstraint(
            "type IN ('recharge','consume','refund')",
            name="ck_pt_type",
        ),
        CheckConstraint(
            "reference_type IN ('admin_recharge','video_job') OR reference_type IS NULL",
            name="ck_pt_reference_type",
        ),
        Index("idx_pt_user_created", "user_id", text("created_at DESC")),
    )


class AdminOperationLog(Base):
    __tablename__ = "admin_operation_logs"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    admin_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    target_user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    operation_type = Column(String(20), nullable=False)
    amount = Column(Integer, nullable=False)
    reason = Column(String(200), nullable=False)

    created_at = Column(DateTime(timezone=True), default=_now)

    __table_args__ = (
        CheckConstraint(
            "operation_type = 'recharge'",
            name="ck_aol_operation_type",
        ),
        Index("idx_aol_admin", "admin_id", text("created_at DESC")),
    )
```

- [ ] **Step 3: Update models/__init__.py exports**

Add to `backend/app/models/__init__.py`:

```python
from app.models.db_models import PointTransaction as PointTransactionORM
from app.models.db_models import AdminOperationLog as AdminOperationLogORM
```

- [ ] **Step 4: Run backend to verify tables are created**

```bash
cd backend && python -c "from app.main import app; print('OK')"
```

Expected: starts up without errors (tables auto-created via Base.metadata.create_all in lifespan).

Note: Because the User model changed significantly (email→phone, display_name→nickname), you may need to drop the existing `users` table first. During development:

```sql
DROP TABLE IF EXISTS point_transactions CASCADE;
DROP TABLE IF EXISTS admin_operation_logs CASCADE;
DROP TABLE IF EXISTS scripts CASCADE;
DROP TABLE IF EXISTS video_jobs CASCADE;
DROP TABLE IF EXISTS batch_jobs CASCADE;
DROP TABLE IF EXISTS assets CASCADE;
DROP TABLE IF EXISTS video_templates CASCADE;
DROP TABLE IF EXISTS avatars CASCADE;
DROP TABLE IF EXISTS users CASCADE;
```

Then restart the backend to recreate all tables.

- [ ] **Step 5: Commit**

```bash
git add backend/app/models/db_models.py backend/app/models/__init__.py && git commit -m "feat: add user auth fields and point system ORM models"
```

---

### Task 4: Create Pydantic schemas for auth and points

**Files:**
- Create: `backend/app/models/user.py`

- [ ] **Step 1: Write the Pydantic models**

```python
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel


# ---- Auth ----

class RegisterRequest(BaseModel):
    phone: str
    password: str
    nickname: Optional[str] = None


class LoginRequest(BaseModel):
    phone: str
    password: str


class UserResponse(BaseModel):
    id: str
    phone: str
    nickname: Optional[str] = None
    points_balance: int
    role: str
    created_at: datetime


class AuthResponse(BaseModel):
    token: str
    user: UserResponse


# ---- Points ----

class PointTransactionItem(BaseModel):
    id: str
    type: str
    amount: int
    balance_after: int
    description: Optional[str] = None
    created_at: datetime


class PointTransactionListResponse(BaseModel):
    items: List[PointTransactionItem]
    total: int


# ---- Admin ----

class RechargeRequest(BaseModel):
    user_id: str
    amount: int
    reason: str


class RechargeResponse(BaseModel):
    user_id: str
    new_balance: int


class RechargeLogItem(BaseModel):
    id: str
    admin_id: str
    target_user_id: str
    amount: int
    reason: str
    created_at: datetime


class RechargeLogListResponse(BaseModel):
    items: List[RechargeLogItem]
    total: int


class UserSearchItem(BaseModel):
    id: str
    phone: str
    nickname: Optional[str] = None
    points_balance: int
```

- [ ] **Step 2: Update models/__init__.py**

Add import:
```python
from app.models.user import (
    RegisterRequest, LoginRequest, UserResponse, AuthResponse,
    PointTransactionItem, PointTransactionListResponse,
    RechargeRequest, RechargeResponse,
    RechargeLogItem, RechargeLogListResponse,
    UserSearchItem,
)
```

- [ ] **Step 3: Commit**

```bash
git add backend/app/models/user.py backend/app/models/__init__.py && git commit -m "feat: add auth and points Pydantic schemas"
```

---

### Task 5: Create auth service

**Files:**
- Create: `backend/app/services/auth_service.py`

- [ ] **Step 1: Write the auth service**

```python
import uuid
from datetime import datetime, timedelta
from typing import Optional

from jose import jwt, JWTError
from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.db_models import User

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(user_id: str, role: str) -> str:
    expire = datetime.utcnow() + timedelta(days=7)
    to_encode = {"sub": user_id, "role": role, "exp": expire}
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm="HS256")


def decode_access_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
    except JWTError:
        return None


async def authenticate_user(db: AsyncSession, phone: str, password: str) -> Optional[User]:
    result = await db.execute(select(User).where(User.phone == phone))
    user = result.scalar_one_or_none()
    if user is None or not verify_password(password, user.password_hash):
        return None
    return user


async def register_user(
    db: AsyncSession, phone: str, password: str, nickname: Optional[str] = None
) -> User:
    user = User(
        id=str(uuid.uuid4()),
        phone=phone,
        password_hash=hash_password(password),
        nickname=nickname,
        points_balance=0,
        role="user",
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


async def get_user_by_phone(db: AsyncSession, phone: str) -> Optional[User]:
    result = await db.execute(select(User).where(User.phone == phone))
    return result.scalar_one_or_none()


async def get_user_by_id(db: AsyncSession, user_id: str) -> Optional[User]:
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/services/auth_service.py && git commit -m "feat: add auth service (password hashing, JWT, register/login)"
```

---

### Task 6: Create auth API router

**Files:**
- Create: `backend/app/api/auth.py`

- [ ] **Step 1: Write the auth router**

```python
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

    # Find or create an admin user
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
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/auth.py && git commit -m "feat: add auth API (register, login, admin-login)"
```

---

### Task 7: Create auth middleware

**Files:**
- Create: `backend/app/middleware/__init__.py` (empty if not exists, or add content)
- Create: `backend/app/middleware/auth_middleware.py`

- [ ] **Step 1: Create middleware/__init__.py**

```python
```

- [ ] **Step 2: Write the auth middleware**

```python
from fastapi import Request, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.services import auth_service

security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
):
    payload = auth_service.decode_access_token(credentials.credentials)
    if payload is None:
        raise HTTPException(status_code=401, detail="无效的认证令牌")

    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(status_code=401, detail="无效的认证令牌")

    user = await auth_service.get_user_by_id(db, user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="用户不存在")

    return user


def require_admin(user=Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    return user
```

- [ ] **Step 3: Commit**

```bash
git add backend/app/middleware/__init__.py backend/app/middleware/auth_middleware.py && git commit -m "feat: add JWT auth middleware with admin role guard"
```

---

### Task 8: Register auth router and middleware in main.py

**Files:**
- Modify: `backend/app/main.py`

- [ ] **Step 1: Import and register auth router**

In `backend/app/main.py`, add import:
```python
from app.api import auth as auth_api
```

Add router registration (before the health check):
```python
app.include_router(auth_api.router, prefix="/api/v1")
```

- [ ] **Step 2: Create middleware directory if needed**

```bash
mkdir -p backend/app/middleware && touch backend/app/middleware/__init__.py
```

- [ ] **Step 3: Start the backend and test the auth endpoints**

```bash
cd backend && python -m uvicorn app.main:app --reload --port 8000
```

Test register:
```bash
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"phone":"13800138000","password":"test123","nickname":"测试用户"}'
```
Expected: returns `{ "token": "eyJ...", "user": { "phone": "13800138000", ... } }`

Test login:
```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"13800138000","password":"test123"}'
```
Expected: returns token and user.

Test admin-login:
```bash
curl "http://localhost:8000/api/v1/auth/admin-login?token=dev-admin-token-16ch"
```
Expected: returns token and user with role "admin".

- [ ] **Step 4: Commit**

```bash
git add backend/app/main.py && git commit -m "feat: register auth API routes in main.py"
```

---

### Task 9: Create point service

**Files:**
- Create: `backend/app/services/point_service.py`

- [ ] **Step 1: Write the point service**

```python
import uuid
from typing import Optional, List
from datetime import datetime

from sqlalchemy import select, func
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

    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="用户不存在")

    old_balance = user.points_balance
    new_balance = old_balance + amount
    user.points_balance = new_balance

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
        reason=reason,
    )

    db.add(tx)
    db.add(admin_log)
    await db.commit()

    return new_balance


async def consume(db: AsyncSession, user_id: str, video_job_id: str) -> None:
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="用户不存在")

    if user.points_balance < POINTS_PER_VIDEO:
        raise HTTPException(status_code=402, detail="积分不足")

    old_balance = user.points_balance
    new_balance = old_balance - POINTS_PER_VIDEO
    user.points_balance = new_balance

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
    user = await db.get(User, user_id)
    if user is None:
        return  # user may have been deleted

    old_balance = user.points_balance
    new_balance = old_balance + POINTS_PER_VIDEO
    user.points_balance = new_balance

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
) -> tuple:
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
    return result.scalars().all()


async def get_admin_recharge_logs(
    db: AsyncSession, page: int = 1, page_size: int = 20
) -> tuple:
    offset = (page - 1) * page_size

    count_query = select(func.count()).select_from(AdminOperationLog)
    total_result = await db.execute(count_query)
    total = total_result.scalar()

    query = (
        select(AdminOperationLog)
        .order_by(AdminOperationLog.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    result = await db.execute(query)
    items = result.scalars().all()

    return items, total
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/services/point_service.py && git commit -m "feat: add point service (recharge, consume, refund)"
```

---

### Task 10: Create users API router

**Files:**
- Create: `backend/app/api/users.py`

- [ ] **Step 1: Write the users router**

```python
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
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/users.py && git commit -m "feat: add users API (me, point transactions)"
```

---

### Task 11: Create admin API router

**Files:**
- Create: `backend/app/api/admin.py`

- [ ] **Step 1: Write the admin router**

```python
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
                id=item.id, admin_id=item.admin_id,
                target_user_id=item.target_user_id,
                amount=item.amount, reason=item.reason,
                created_at=item.created_at,
            )
            for item in items
        ],
        total=total,
    )
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/admin.py && git commit -m "feat: add admin API (user search, recharge, recharge logs)"
```

---

### Task 12: Register users and admin routers in main.py

**Files:**
- Modify: `backend/app/main.py`

- [ ] **Step 1: Add imports and register routers**

In `backend/app/main.py`, add:
```python
from app.api import users as users_api
from app.api import admin as admin_api
```

Add router registrations:
```python
app.include_router(users_api.router, prefix="/api/v1")
app.include_router(admin_api.router, prefix="/api/v1")
```

- [ ] **Step 2: Verify endpoints work**

```bash
cd backend && python -m uvicorn app.main:app --reload --port 8000
```

Test users/me:
```bash
TOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"13800138000","password":"test123"}' | python -c "import sys,json; print(json.load(sys.stdin)['token'])")

curl http://localhost:8000/api/v1/users/me -H "Authorization: Bearer $TOKEN"
```

Test admin recharge:
```bash
ADMIN_TOKEN=$(curl -s "http://localhost:8000/api/v1/auth/admin-login?token=dev-admin-token-16ch" | python -c "import sys,json; print(json.load(sys.stdin)['token'])")

# First search for the user to get their ID
curl "http://localhost:8000/api/v1/admin/users/search?q=138" \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# Recharge
curl -X POST http://localhost:8000/api/v1/admin/points/recharge \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"user_id":"<USER_ID_FROM_SEARCH>","amount":100,"reason":"线下转账充值"}'
```

- [ ] **Step 3: Commit**

```bash
git add backend/app/main.py && git commit -m "feat: register users and admin API routes"
```

---

### Task 13: Integrate point check into video creation

**Files:**
- Modify: `backend/app/api/videos.py`
- Modify: `backend/app/services/video_service.py`

- [ ] **Step 1: Read the existing video creation code**

Read `backend/app/api/videos.py` and `backend/app/services/video_service.py` to find the `create_video_task` or equivalent function.

- [ ] **Step 2: Add auth dependency and point check before video creation**

In the video creation endpoint, add:
```python
from app.middleware.auth_middleware import get_current_user
from app.services import point_service

# In the create endpoint, before creating the video job:
@router.post("/videos/create", ...)
async def create_video(
    ...,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Check balance
    if user.points_balance < point_service.POINTS_PER_VIDEO:
        raise HTTPException(
            status_code=402,
            detail=f"积分不足，需要{point_service.POINTS_PER_VIDEO}积分，当前{user.points_balance}积分",
        )

    # Deduct points
    video_job_id = str(uuid.uuid4())  # generated before commit
    await point_service.consume(db, user.id, video_job_id)

    # ... existing video creation logic
```

Note: The exact integration depends on the current implementation. The key is: validate balance, deduct points, and pass the video_job_id so that on failure, refund can find the original transaction.

- [ ] **Step 3: Commit**

```bash
git add backend/app/api/videos.py backend/app/services/video_service.py && git commit -m "feat: integrate point check and deduction into video creation"
```

---

### Task 14: Integrate point refund on task cancel/failure

**Files:**
- Modify: `backend/app/services/task_service.py`

- [ ] **Step 1: Add refund to cancel_task**

In `backend/app/services/task_service.py`, modify `cancel_task`:

Add import at top:
```python
from app.services import point_service
```

Modify the `cancel_task` method to add refund before marking cancelled:
```python
    async def cancel_task(self, task_id: str) -> None:
        result = await self.db.execute(
            select(VideoJobORM).where(VideoJobORM.id == task_id)
        )
        vj = result.scalar_one_or_none()
        if not vj:
            raise ValueError("Task not found")
        if vj.status in ("completed", "failed", "cancelled"):
            raise ValueError("Task is already in a terminal state")

        # Refund points if task was consuming user credits
        if vj.user_id:
            await point_service.refund(self.db, vj.user_id, task_id)

        vj.status = "cancelled"
        vj.updated_at = datetime.now(timezone.utc)
        await self.db.commit()
```

Note: When the Celery tasks in `backend/app/tasks/video_pipeline.py` are implemented (currently stubs), the error handler of each step should call `point_service.refund(db, job.user_id, job.id)` before setting the job status to "failed".

- [ ] **Step 2: Commit**

```bash
git add backend/app/services/task_service.py && git commit -m "feat: auto-refund points on video job cancel"
```

---

### Task 15: Create frontend auth utilities

**Files:**
- Create: `src/lib/auth.ts`

- [ ] **Step 1: Write the auth utility**

```typescript
import { API_BASE } from './api';

export interface User {
    id: string;
    phone: string;
    nickname: string | null;
    points_balance: number;
    role: string;
    created_at: string;
}

interface AuthResponse {
    token: string;
    user: User;
}

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

export function getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
}

export function getUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as User;
    } catch {
        return null;
    }
}

export function isLoggedIn(): boolean {
    return getToken() !== null;
}

export function isAdmin(): boolean {
    const user = getUser();
    return user?.role === 'admin';
}

function saveAuth(data: AuthResponse) {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
}

export function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}

export async function login(phone: string, password: string): Promise<AuthResponse> {
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || '登录失败');
    }
    const data = await res.json() as AuthResponse;
    saveAuth(data);
    return data;
}

export async function register(
    phone: string, password: string, nickname?: string
): Promise<AuthResponse> {
    const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password, nickname }),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || '注册失败');
    }
    const data = await res.json() as AuthResponse;
    saveAuth(data);
    return data;
}

export async function adminLogin(secretToken: string): Promise<AuthResponse> {
    const res = await fetch(
        `${API_BASE}/auth/admin-login?token=${encodeURIComponent(secretToken)}`
    );
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || '管理员登录失败');
    }
    const data = await res.json() as AuthResponse;
    saveAuth(data);
    return data;
}

export async function apiGet<T>(path: string): Promise<T> {
    const token = getToken();
    const res = await fetch(`${API_BASE}${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
        if (res.status === 401) {
            clearAuth();
            throw new Error('登录已过期，请重新登录');
        }
        const err = await res.json();
        throw new Error(err.detail || `请求失败: ${res.status}`);
    }
    return res.json();
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
    const token = getToken();
    const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
    });
    if (!res.ok) {
        if (res.status === 401) {
            clearAuth();
            throw new Error('登录已过期，请重新登录');
        }
        const err = await res.json();
        throw new Error(err.detail || `请求失败: ${res.status}`);
    }
    return res.json();
}

export function logout() {
    clearAuth();
    window.location.hash = '#/login';
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/auth.ts && git commit -m "feat: add frontend auth utilities (login, register, admin-login, api helpers)"
```

---

### Task 16: Create Login page

**Files:**
- Create: `src/pages/Login.tsx`

- [ ] **Step 1: Write the Login page**

```tsx
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { login, register, adminLogin, isAdmin } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sparkles } from 'lucide-react';

export default function Login() {
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [nickname, setNickname] = useState('');
    const [isRegister, setIsRegister] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    // Admin secret token mode
    const adminToken = searchParams.get('token');
    if (adminToken && adminToken.length >= 16) {
        setLoading(true);
        adminLogin(adminToken).then(() => {
            navigate('/admin/points');
        }).catch((e) => {
            setError('管理员密钥无效');
            setLoading(false);
        });
    }

    const handleSubmit = async () => {
        setError('');
        setLoading(true);
        try {
            if (isRegister) {
                await register(phone, password, nickname || undefined);
            } else {
                const result = await login(phone, password);
                // Navigate based on role
                if (isAdmin()) {
                    navigate('/admin/points');
                } else {
                    navigate('/dashboard');
                }
                return;
            }
            navigate('/dashboard');
        } catch (e) {
            setError(e instanceof Error ? e.message : '操作失败');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-neutral-50">
            <div className="w-full max-w-sm">
                <div className="text-center mb-8">
                    <Sparkles className="w-10 h-10 text-accent-purple mx-auto mb-3" />
                    <h1 className="text-2xl font-bold gradient-text">播小匠</h1>
                    <p className="text-sm text-neutral-500 mt-1">AI口播视频批量生成平台</p>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-neutral-100 p-6 space-y-4">
                    <Input
                        placeholder="手机号"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        maxLength={11}
                    />
                    <Input
                        type="password"
                        placeholder="密码（至少6位）"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    {isRegister && (
                        <Input
                            placeholder="昵称（可选）"
                            value={nickname}
                            onChange={(e) => setNickname(e.target.value)}
                        />
                    )}

                    {error && (
                        <p className="text-sm text-red-500">{error}</p>
                    )}

                    <Button
                        className="w-full"
                        onClick={handleSubmit}
                        disabled={loading}
                    >
                        {loading ? '请稍候...' : isRegister ? '注册' : '登录'}
                    </Button>

                    <p className="text-center text-sm text-neutral-400">
                        {isRegister ? '已有账号？' : '没有账号？'}
                        <button
                            className="text-primary ml-1 hover:underline"
                            onClick={() => { setIsRegister(!isRegister); setError(''); }}
                        >
                            {isRegister ? '去登录' : '去注册'}
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Login.tsx && git commit -m "feat: add Login page with phone auth and admin secret token support"
```

---

### Task 17: Update App.tsx with auth routes

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: Add Login route outside Layout**

Add the import:
```tsx
import Login from './pages/Login'
```

Add the route before the Layout group:
```tsx
<Route path="/login" element={<Login />} />
```

- [ ] **Step 2: Add admin route check in App**

No changes needed to `main.tsx` — HashRouter is already configured.

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx && git commit -m "feat: add login and admin routes to App"
```

---

### Task 18: Create Points page

**Files:**
- Create: `src/pages/Points.tsx`

- [ ] **Step 1: Write the Points page**

```tsx
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUser, isLoggedIn, apiGet } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface PointTransaction {
    id: string;
    type: string;
    amount: number;
    balance_after: number;
    description: string | null;
    created_at: string;
}

const typeLabels: Record<string, string> = {
    recharge: '充值',
    consume: '消耗',
    refund: '退款',
};

export default function Points() {
    const navigate = useNavigate();
    const user = getUser();
    const [transactions, setTransactions] = useState<PointTransaction[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);

    useEffect(() => {
        if (!isLoggedIn()) {
            navigate('/login');
            return;
        }
        apiGet<{ items: PointTransaction[]; total: number }>(
            `/users/me/point-transactions?page=${page}&page_size=20`
        ).then((data) => {
            setTransactions(data.items);
            setTotal(data.total);
        }).catch(() => {});
    }, [page]);

    const totalPages = Math.ceil(total / 20);

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <h1 className="text-2xl font-bold">我的积分</h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                    <CardHeader><CardTitle className="text-sm">当前积分</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-3xl font-bold text-primary">{user?.points_balance ?? 0}</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader><CardTitle className="text-sm">本月消耗</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-3xl font-bold text-neutral-700">
                            {transactions.filter(t => t.type === 'consume').length * 5}
                        </p>
                        <p className="text-xs text-neutral-400 mt-1">本月已生成视频</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader><CardTitle className="text-sm">累计充值</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-3xl font-bold text-neutral-700">
                            {transactions
                                .filter(t => t.type === 'recharge')
                                .reduce((sum, t) => sum + t.amount, 0)}
                        </p>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader><CardTitle>积分流水</CardTitle></CardHeader>
                <CardContent>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-neutral-400 border-b">
                                <th className="text-left py-2">类型</th>
                                <th className="text-right py-2">金额</th>
                                <th className="text-right py-2">余额</th>
                                <th className="text-left py-2">说明</th>
                                <th className="text-right py-2">时间</th>
                            </tr>
                        </thead>
                        <tbody>
                            {transactions.map((tx) => (
                                <tr key={tx.id} className="border-b border-neutral-50">
                                    <td className="py-2">{typeLabels[tx.type] || tx.type}</td>
                                    <td className={`py-2 text-right ${tx.amount > 0 ? 'text-green-600' : 'text-red-500'}`}>
                                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                                    </td>
                                    <td className="py-2 text-right">{tx.balance_after}</td>
                                    <td className="py-2 text-neutral-500">{tx.description || '-'}</td>
                                    <td className="py-2 text-right text-neutral-400">
                                        {new Date(tx.created_at).toLocaleDateString('zh-CN')}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {totalPages > 1 && (
                        <div className="flex justify-center gap-2 mt-4">
                            <Button
                                variant="outline" size="sm"
                                disabled={page <= 1}
                                onClick={() => setPage(p => p - 1)}
                            >
                                上一页
                            </Button>
                            <span className="text-sm text-neutral-400 py-1">
                                {page} / {totalPages}
                            </span>
                            <Button
                                variant="outline" size="sm"
                                disabled={page >= totalPages}
                                onClick={() => setPage(p => p + 1)}
                            >
                                下一页
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Points.tsx && git commit -m "feat: add Points page (balance, transaction history)"
```

---

### Task 19: Create AdminPoints page

**Files:**
- Create: `src/pages/AdminPoints.tsx`

- [ ] **Step 1: Write the AdminPoints page**

```tsx
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { isLoggedIn, isAdmin, apiGet, apiPost, adminLogin } from '@/lib/auth';
import type { User } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft } from 'lucide-react';

interface RechargeLog {
    id: string;
    admin_id: string;
    target_user_id: string;
    amount: number;
    reason: string;
    created_at: string;
}

export default function AdminPoints() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<User[]>([]);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [rechargeAmount, setRechargeAmount] = useState('');
    const [rechargeReason, setRechargeReason] = useState('');
    const [message, setMessage] = useState('');
    const [logs, setLogs] = useState<RechargeLog[]>([]);

    // Admin secret token auto-login
    const adminToken = searchParams.get('token');
    useEffect(() => {
        if (!isLoggedIn() || !isAdmin()) {
            if (adminToken) {
                adminLogin(adminToken).then(() => {
                    loadLogs();
                }).catch(() => {
                    navigate('/login');
                });
            } else {
                navigate('/login');
            }
        } else {
            loadLogs();
        }
    }, []);

    const loadLogs = async () => {
        try {
            const data = await apiGet<{ items: RechargeLog[]; total: number }>(
                '/admin/recharge-logs?page=1&page_size=50'
            );
            setLogs(data.items);
        } catch {}
    };

    const handleSearch = async () => {
        if (!searchQuery.trim()) return;
        try {
            const users = await apiGet<User[]>(`/admin/users/search?q=${encodeURIComponent(searchQuery)}`);
            setSearchResults(users);
        } catch {}
    };

    const handleRecharge = async () => {
        if (!selectedUser || !rechargeAmount) return;
        const amount = parseInt(rechargeAmount, 10);
        if (isNaN(amount) || amount <= 0) {
            setMessage('请输入有效的充值金额');
            return;
        }
        if (!rechargeReason.trim()) {
            setMessage('请填写充值原因');
            return;
        }
        setMessage('');
        try {
            const result = await apiPost<{ user_id: string; new_balance: number }>(
                '/admin/points/recharge',
                { user_id: selectedUser.id, amount, reason: rechargeReason }
            );
            setMessage(`充值成功！用户余额：${result.new_balance} 积分`);
            setSelectedUser({ ...selectedUser, points_balance: result.new_balance });
            setRechargeAmount('');
            setRechargeReason('');
            loadLogs();
        } catch (e) {
            setMessage(e instanceof Error ? e.message : '充值失败');
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <h1 className="text-2xl font-bold">积分管理</h1>
            </div>

            {/* User Search */}
            <Card>
                <CardHeader><CardTitle>搜索用户</CardTitle></CardHeader>
                <CardContent>
                    <div className="flex gap-2">
                        <Input
                            placeholder="输入手机号搜索"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                        />
                        <Button onClick={handleSearch}>搜索</Button>
                    </div>
                    {searchResults.length > 0 && (
                        <div className="mt-3 space-y-2">
                            {searchResults.map((u) => (
                                <div
                                    key={u.id}
                                    className={`p-3 rounded-lg cursor-pointer border ${
                                        selectedUser?.id === u.id
                                            ? 'border-primary bg-primary-50'
                                            : 'border-neutral-100 hover:bg-neutral-50'
                                    }`}
                                    onClick={() => setSelectedUser(u)}
                                >
                                    <p className="font-medium">
                                        {u.nickname || '未设置昵称'}
                                        <span className="text-neutral-400 ml-2">{u.phone}</span>
                                    </p>
                                    <p className="text-sm text-neutral-500">
                                        当前积分：{u.points_balance}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Recharge */}
            {selectedUser && (
                <Card>
                    <CardHeader><CardTitle>积分充值</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                            <p className="text-sm text-neutral-500">
                                用户：{selectedUser.nickname || '未设置'} ({selectedUser.phone})
                            </p>
                            <p className="text-sm text-neutral-500">
                                当前积分：{selectedUser.points_balance}
                            </p>
                        </div>
                        <Input
                            type="number"
                            placeholder="充值积分数量"
                            value={rechargeAmount}
                            onChange={(e) => setRechargeAmount(e.target.value)}
                            min={1}
                        />
                        <Input
                            placeholder="充值原因（必填）"
                            value={rechargeReason}
                            onChange={(e) => setRechargeReason(e.target.value)}
                        />
                        <Button onClick={handleRecharge}>确认充值</Button>
                        {message && (
                            <p className={`text-sm ${message.includes('成功') ? 'text-green-600' : 'text-red-500'}`}>
                                {message}
                            </p>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Recharge Logs */}
            <Card>
                <CardHeader><CardTitle>充值记录</CardTitle></CardHeader>
                <CardContent>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-neutral-400 border-b">
                                <th className="text-left py-2">金额</th>
                                <th className="text-left py-2">原因</th>
                                <th className="text-right py-2">时间</th>
                            </tr>
                        </thead>
                        <tbody>
                            {logs.map((log) => (
                                <tr key={log.id} className="border-b border-neutral-50">
                                    <td className="py-2 text-green-600">+{log.amount}</td>
                                    <td className="py-2 text-neutral-500">{log.reason}</td>
                                    <td className="py-2 text-right text-neutral-400">
                                        {new Date(log.created_at).toLocaleString('zh-CN')}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </CardContent>
            </Card>
        </div>
    );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/AdminPoints.tsx && git commit -m "feat: add AdminPoints page (user search, recharge, logs)"
```

---

### Task 20: Update Sidebar with new menu items

**Files:**
- Modify: `src/components/Sidebar.tsx`

- [ ] **Step 1: Add new navigation items**

In `src/components/Sidebar.tsx`, add imports:
```tsx
import { Coins, Shield } from 'lucide-react';
import { isAdmin } from '@/lib/auth';
```

Update the `sidebarItems` array:
```tsx
const sidebarItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: '工作台' },
    { to: '/script-studio', icon: FileText, label: 'AI脚本' },
    { to: '/video-creation', icon: Video, label: '视频制作' },
    { to: '/batch-jobs', icon: Layers, label: '批量生成' },
    { to: '/assets', icon: Image, label: '素材库' },
    { to: '/task-center', icon: ClipboardList, label: '任务中心' },
    { to: '/points', icon: Coins, label: '我的积分' },
    ...(isAdmin() ? [{ to: '/admin/points', icon: Shield, label: '积分管理' }] : []),
];
```

- [ ] **Step 2: Commit**

```bash
git add src/components/Sidebar.tsx && git commit -m "feat: add points and admin menu items to Sidebar"
```

---

### Task 21: Add new routes to App.tsx for pages

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: Add imports and Layout-wrapped routes**

```tsx
import Points from './pages/Points'
import AdminPoints from './pages/AdminPoints'
```

Add inside the Layout route group:
```tsx
<Route path="/points" element={<Points />} />
<Route path="/admin/points" element={<AdminPoints />} />
```

Full updated Layout group:
```tsx
<Route element={<Layout />}>
    <Route path="/dashboard" element={<Dashboard />} />
    <Route path="/script-studio" element={<ScriptStudio />} />
    <Route path="/video-creation" element={<VideoCreation />} />
    <Route path="/batch-jobs" element={<BatchJobs />} />
    <Route path="/assets" element={<AssetLibrary />} />
    <Route path="/task-center" element={<TaskCenter />} />
    <Route path="/points" element={<Points />} />
    <Route path="/admin/points" element={<AdminPoints />} />
</Route>
```

- [ ] **Step 2: Commit**

```bash
git add src/App.tsx && git commit -m "feat: add Points and AdminPoints routes to App"
```

---

### Task 22: Final integration verification

- [ ] **Step 1: Start full stack**

```bash
# Terminal 1: Backend
cd backend && python -m uvicorn app.main:app --reload --port 8000

# Terminal 2: Frontend
npm run dev
```

- [ ] **Step 2: Test full flow**

1. Open `http://localhost:3000/#/login` — register a new user
2. Log out, log back in — verify redirect to dashboard
3. Open `http://localhost:3000/#/admin?token=dev-admin-token-16ch` — verify auto-login as admin
4. In admin page, search the registered user, recharge 100 points
5. Log out, log in as the regular user, go to 我的积分 — verify points show 100
6. Go to 视频制作, attempt to generate — verify balance check in frontend

- [ ] **Step 3: Commit any remaining files**

```bash
git status && git add -A && git commit -m "chore: final integration verification for user point system"
```
