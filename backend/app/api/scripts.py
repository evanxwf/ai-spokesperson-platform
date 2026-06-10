"""
Script generation API routes.
See TECH_SPEC §2.3 and §11.1.
"""

from fastapi import APIRouter, Query

from app.models.script import (
    ScriptGenerateRequest,
    ScriptGenerateResponse,
    Script,
    ScriptTemplate,
)

router = APIRouter(tags=["scripts"])


@router.post("/scripts/generate", response_model=ScriptGenerateResponse)
async def generate_script(request: ScriptGenerateRequest):
    raise NotImplementedError


@router.get("/scripts/history", response_model=list[ScriptGenerateResponse])
async def get_script_history(page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100)):
    raise NotImplementedError


@router.get("/scripts/{script_id}", response_model=ScriptGenerateResponse)
async def get_script(script_id: str):
    raise NotImplementedError


@router.post("/scripts/{script_id}/favorite")
async def favorite_script(script_id: str):
    raise NotImplementedError


@router.delete("/scripts/{script_id}")
async def delete_script(script_id: str):
    raise NotImplementedError


@router.get("/scripts/templates", response_model=list[ScriptTemplate])
async def get_script_templates(category: str = Query(None)):
    raise NotImplementedError
