"""
Asset / material management API routes.
See TECH_SPEC §8 and §11.1.
"""

import asyncio
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.storage import get_storage
from app.models.asset import Asset, AssetCategory, AssetListResponse, AssetType
from app.models.db_models import Asset as AssetORM

router = APIRouter(tags=["assets"])

# Placeholder user_id until auth middleware is in place
_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"

MIME_TYPE_MAP = {
    "image": AssetType.IMAGE,
    "video": AssetType.VIDEO,
    "audio": AssetType.AUDIO,
}


def _detect_type(mime_type: str) -> AssetType:
    for prefix, asset_type in MIME_TYPE_MAP.items():
        if mime_type.startswith(prefix):
            return asset_type
    return AssetType.IMAGE


@router.post("/assets/upload", response_model=Asset)
async def upload_asset(
    file: UploadFile = File(...),
    category: AssetCategory = Form(...),
    tags: str = Form(""),
    db: AsyncSession = Depends(get_db),
):
    storage = get_storage()

    content = await file.read()
    mime_type = file.content_type or "application/octet-stream"
    asset_type = _detect_type(mime_type)

    asset_id = str(uuid.uuid4())
    object_key = f"{_DEFAULT_USER_ID}/{asset_id}/{file.filename}"

    url = await storage.upload(object_key, content, mime_type)

    tag_list = [t.strip() for t in tags.split(",") if t.strip()]

    db_asset = AssetORM(
        id=asset_id,
        user_id=_DEFAULT_USER_ID,
        name=file.filename,
        type=asset_type.value,
        category=category.value,
        mime_type=mime_type,
        size_bytes=len(content),
        storage_provider="minio",
        bucket=storage.bucket,
        object_key=object_key,
        url=url,
        tags=tag_list,
    )
    db.add(db_asset)
    await db.commit()
    await db.refresh(db_asset)

    return await _to_pydantic(db_asset, storage)


@router.get("/assets", response_model=AssetListResponse)
async def list_assets(
    category: Optional[AssetCategory] = Query(None),
    type: Optional[AssetType] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    storage = get_storage()
    query = select(AssetORM)
    count_query = select(func.count(AssetORM.id))

    if category:
        query = query.where(AssetORM.category == category.value)
        count_query = count_query.where(AssetORM.category == category.value)
    if type:
        query = query.where(AssetORM.type == type.value)
        count_query = count_query.where(AssetORM.type == type.value)

    total = (await db.execute(count_query)).scalar() or 0
    query = query.order_by(AssetORM.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(query)
    rows = result.scalars().all()

    items = await asyncio.gather(*[_to_pydantic(row, storage) for row in rows])
    return AssetListResponse(items=list(items), total=total)


@router.get("/assets/{asset_id}", response_model=Asset)
async def get_asset(asset_id: str, db: AsyncSession = Depends(get_db)):
    storage = get_storage()
    result = await db.execute(select(AssetORM).where(AssetORM.id == asset_id))
    row = result.scalar_one_or_none()
    if not row:
        from fastapi.responses import JSONResponse
        return JSONResponse({"detail": "Asset not found"}, status_code=404)

    # Update usage_count and last_used_at
    row.usage_count = (row.usage_count or 0) + 1
    import datetime
    row.last_used_at = datetime.datetime.utcnow()
    await db.commit()
    await db.refresh(row)

    return await _to_pydantic(row, storage)


@router.delete("/assets/{asset_id}")
async def delete_asset(asset_id: str, db: AsyncSession = Depends(get_db)):
    storage = get_storage()
    result = await db.execute(select(AssetORM).where(AssetORM.id == asset_id))
    row = result.scalar_one_or_none()
    if not row:
        from fastapi.responses import JSONResponse
        return JSONResponse({"detail": "Asset not found"}, status_code=404)

    await storage.delete(row.object_key)
    await db.delete(row)
    await db.commit()
    return {"status": "deleted", "id": asset_id}


async def _to_pydantic(row: AssetORM, storage) -> Asset:
    presigned_url = await storage.get_presigned_url(row.object_key, expires=86400)
    return Asset(
        id=row.id,
        user_id=row.user_id,
        workspace_id=row.workspace_id,
        name=row.name,
        type=AssetType(row.type),
        category=AssetCategory(row.category),
        mime_type=row.mime_type or "",
        size_bytes=row.size_bytes or 0,
        storage_provider=row.storage_provider or "minio",
        bucket=row.bucket or "",
        object_key=row.object_key or "",
        url=presigned_url,
        thumbnail_url=row.thumbnail_url or "",
        width=row.width,
        height=row.height,
        duration=row.duration,
        usage_count=row.usage_count or 0,
        last_used_at=row.last_used_at,
        tags=row.tags or [],
        metadata=row.metadata_ or {},
        created_at=row.created_at,
        updated_at=row.updated_at,
    )
