"""
TTS synthesis service.
Multi-provider TTS orchestration with audio post-processing.
See TECH_SPEC §3.2 multi-provider architecture and §3.3 audio pipeline.
"""

import time
import uuid
from app.models.tts import TTSSynthesizeRequest, TTSSynthesizeResponse, Voice
from app.providers.tts import TTSFactory


# In-memory audio store for preview/retrieval (MVP — no DB persistence for TTS audio)
_audio_store: dict[str, bytes] = {}


class TTSService:
    async def synthesize(self, request: TTSSynthesizeRequest) -> TTSSynthesizeResponse:
        text = request.text or ""
        if not text:
            text = "欢迎使用AI口播短视频生成平台，这是一段试听音频。"
        provider = TTSFactory.get_provider(request.provider)

        start_time = time.time()
        audio_bytes = await provider.synthesize(
            text=text,
            voice_id=request.voice_id,
            speed=request.speed,
        )
        latency_ms = int((time.time() - start_time) * 1000)

        audio_id = str(uuid.uuid4())
        _audio_store[audio_id] = audio_bytes

        duration = len(audio_bytes) / 24000 / 2  # approximate for 16-bit mono 24kHz
        cost = provider.calculate_cost(len(text))

        return TTSSynthesizeResponse(
            id=audio_id,
            audio_url=f"/api/v1/tts/{audio_id}/preview",
            duration=round(duration, 2),
            waveform_data=[],
            cost=round(cost, 4),
            latency_ms=latency_ms,
        )

    async def get_voices(self, provider: str = "mock", language: str = "zh") -> list[Voice]:
        p = TTSFactory.get_provider(provider)
        return await p.get_voices(language=language)

    async def get_audio(self, audio_id: str) -> bytes:
        audio = _audio_store.get(audio_id)
        if audio is None:
            raise ValueError(f"audio not found: {audio_id}")
        return audio

    async def delete(self, audio_id: str) -> None:
        _audio_store.pop(audio_id, None)
