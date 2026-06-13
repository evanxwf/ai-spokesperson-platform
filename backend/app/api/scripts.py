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


# ── Extract & Rewrite endpoints ──

from pydantic import BaseModel
from app.services.extract_service import extract_from_link
from app.services.rewrite_service import rewrite_service


class ExtractRequest(BaseModel):
    url: str


class RewriteRequest(BaseModel):
    source_text: str
    mode: str  # style_switch | dedup | expand | extract_sell
    target_style: str | None = None
    industry: str | None = None
    version_count: int = 3


@router.post("/scripts/extract")
async def extract_script(req: ExtractRequest):
    """从抖音链接提取文案"""
    import re
    if not re.search(r"(v\.douyin\.com|douyin\.com/video/)", req.url):
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="链接格式不正确，请粘贴抖音分享链接")

    try:
        result = await extract_from_link(req.url)
        return result
    except ValueError as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=502, detail=f"第三方服务暂时不可用: {str(e)}")


@router.post("/scripts/rewrite")
async def rewrite_script(req: RewriteRequest):
    """改写提取的文案"""
    try:
        result = await rewrite_service.rewrite(
            source_text=req.source_text,
            mode=req.mode,
            target_style=req.target_style,
            industry=req.industry,
            version_count=req.version_count,
        )
        import uuid
        result["id"] = f"rew_{uuid.uuid4().hex[:8]}"
        return result
    except ValueError as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=f"改写失败: {str(e)}")
