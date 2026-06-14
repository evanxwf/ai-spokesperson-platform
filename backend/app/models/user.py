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
    target_user_phone: str
    target_user_nickname: Optional[str] = None
    amount: int
    balance_after: int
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
