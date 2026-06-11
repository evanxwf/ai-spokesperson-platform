"""
Script generation API routes.
See TECH_SPEC §2.3 and §11.1.
"""

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.script import (
    ScriptGenerateRequest,
    ScriptGenerateResponse,
    ScriptHistoryResponse,
    ScriptTemplate,
)
from app.services.script_service import ScriptService

router = APIRouter(tags=["scripts"])


@router.post("/scripts/generate", response_model=ScriptGenerateResponse)
async def generate_script(request: ScriptGenerateRequest, db: AsyncSession = Depends(get_db)):
    svc = ScriptService(db)
    try:
        return await svc.generate(request)
    except Exception as e:
        return JSONResponse({"detail": f"Script generation failed: {str(e)}"}, status_code=500)


@router.get("/scripts/history", response_model=ScriptHistoryResponse)
async def get_script_history(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: str = Query(""),
    db: AsyncSession = Depends(get_db),
):
    svc = ScriptService(db)
    items, total = await svc.get_history(page=page, limit=limit, search=search)
    return ScriptHistoryResponse(items=items, total=total)


@router.get("/scripts/templates", response_model=list[ScriptTemplate])
async def get_script_templates(
    category: str = Query(None),
    db: AsyncSession = Depends(get_db),
):
    svc = ScriptService(db)
    return await svc.get_templates(category=category)


@router.get("/scripts/{script_id}", response_model=ScriptGenerateResponse)
async def get_script(script_id: str, db: AsyncSession = Depends(get_db)):
    svc = ScriptService(db)
    try:
        return await svc.get_script(script_id)
    except ValueError:
        return JSONResponse({"detail": "Script not found"}, status_code=404)


@router.post("/scripts/{script_id}/favorite")
async def favorite_script(script_id: str, db: AsyncSession = Depends(get_db)):
    svc = ScriptService(db)
    try:
        await svc.favorite(script_id)
        return {"status": "ok", "id": script_id}
    except ValueError:
        return JSONResponse({"detail": "Script not found"}, status_code=404)


@router.delete("/scripts/{script_id}")
async def delete_script(script_id: str, db: AsyncSession = Depends(get_db)):
    svc = ScriptService(db)
    try:
        await svc.delete(script_id)
        return {"status": "deleted", "id": script_id}
    except ValueError:
        return JSONResponse({"detail": "Script not found"}, status_code=404)
