"""
TTS synthesis API routes.
See TECH_SPEC §3.4 and §11.1.
"""

from fastapi import APIRouter, Query, Depends
from fastapi.responses import Response, JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.tts import TTSSynthesizeRequest, TTSSynthesizeResponse, Voice
from app.services.tts_service import TTSService

router = APIRouter(tags=["tts"])


@router.post("/tts/synthesize", response_model=TTSSynthesizeResponse)
async def synthesize_tts(request: TTSSynthesizeRequest, db: AsyncSession = Depends(get_db)):
    svc = TTSService()
    try:
        return await svc.synthesize(request)
    except Exception as e:
        return JSONResponse({"detail": str(e)}, status_code=500)


@router.get("/tts/voices", response_model=list[Voice])
async def get_tts_voices(
    provider: str = Query("mock"),
    language: str = Query("zh"),
    db: AsyncSession = Depends(get_db),
):
    svc = TTSService()
    try:
        return await svc.get_voices(provider=provider, language=language)
    except Exception as e:
        return JSONResponse({"detail": str(e)}, status_code=500)


@router.get("/tts/{audio_id}/preview")
async def preview_tts_audio(audio_id: str, db: AsyncSession = Depends(get_db)):
    svc = TTSService()
    try:
        audio = await svc.get_audio(audio_id)
        return Response(content=audio, media_type="audio/wav")
    except ValueError as e:
        return JSONResponse({"detail": str(e)}, status_code=404)


@router.delete("/tts/{audio_id}")
async def delete_tts_audio(audio_id: str, db: AsyncSession = Depends(get_db)):
    svc = TTSService()
    await svc.delete(audio_id)
    return {"ok": True}
