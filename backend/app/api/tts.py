"""
TTS synthesis API routes.
See TECH_SPEC §3.4 and §11.1.
"""

from fastapi import APIRouter, Query

from app.models.tts import TTSSynthesizeRequest, TTSSynthesizeResponse, Voice

router = APIRouter(tags=["tts"])


@router.post("/tts/synthesize", response_model=TTSSynthesizeResponse)
async def synthesize_tts(request: TTSSynthesizeRequest):
    raise NotImplementedError


@router.get("/tts/voices", response_model=list[Voice])
async def get_tts_voices(
    provider: str = Query("volcano"),
    language: str = Query("zh"),
):
    raise NotImplementedError


@router.get("/tts/{audio_id}/preview")
async def preview_tts_audio(audio_id: str):
    raise NotImplementedError


@router.delete("/tts/{audio_id}")
async def delete_tts_audio(audio_id: str):
    raise NotImplementedError
