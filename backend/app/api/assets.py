"""
Asset / material management API routes.
See TECH_SPEC §8 and §11.1.
"""

from typing import Optional
from fastapi import APIRouter, Query, UploadFile, File, Form

from app.models.asset import Asset, AssetCategory, AssetType

router = APIRouter(tags=["assets"])


@router.post("/assets/upload", response_model=Asset)
async def upload_asset(
    file: UploadFile = File(...),
    category: AssetCategory = Form(...),
    tags: str = Form(""),
):
    raise NotImplementedError


@router.get("/assets", response_model=list[Asset])
async def list_assets(
    category: Optional[AssetCategory] = Query(None),
    type: Optional[AssetType] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    raise NotImplementedError


@router.get("/assets/{asset_id}", response_model=Asset)
async def get_asset(asset_id: str):
    raise NotImplementedError


@router.delete("/assets/{asset_id}")
async def delete_asset(asset_id: str):
    raise NotImplementedError
