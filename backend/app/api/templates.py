"""
Video template API routes.
See TECH_SPEC §6.4 and §11.1.
"""

from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.template import (
    VideoTemplateResponse,
    VideoTemplateCreateRequest,
    VideoTemplateUpdateRequest,
)
from app.services.template_service import TemplateService

router = APIRouter(tags=["templates"])


@router.get("/templates", response_model=list[VideoTemplateResponse])
async def list_templates(
    category: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    svc = TemplateService(db)
    return await svc.list_templates(category=category)


@router.get("/templates/{template_id}", response_model=VideoTemplateResponse)
async def get_template(template_id: str, db: AsyncSession = Depends(get_db)):
    svc = TemplateService(db)
    try:
        return await svc.get_template(template_id)
    except ValueError:
        return JSONResponse({"detail": "Template not found"}, status_code=404)


@router.post("/templates", response_model=VideoTemplateResponse, status_code=201)
async def create_template(request: VideoTemplateCreateRequest, db: AsyncSession = Depends(get_db)):
    svc = TemplateService(db)
    return await svc.create_template(request)


@router.put("/templates/{template_id}", response_model=VideoTemplateResponse)
async def update_template(template_id: str, request: VideoTemplateUpdateRequest, db: AsyncSession = Depends(get_db)):
    svc = TemplateService(db)
    try:
        return await svc.update_template(template_id, request)
    except ValueError:
        return JSONResponse({"detail": "Template not found"}, status_code=404)


@router.delete("/templates/{template_id}")
async def delete_template(template_id: str, db: AsyncSession = Depends(get_db)):
    svc = TemplateService(db)
    try:
        await svc.delete_template(template_id)
        return {"status": "deleted", "id": template_id}
    except ValueError:
        return JSONResponse({"detail": "Template not found"}, status_code=404)
