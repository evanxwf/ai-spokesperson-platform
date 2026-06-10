"""
TTS synthesis service.
Multi-provider TTS orchestration with audio post-processing pipeline.
See TECH_SPEC §3.2 multi-provider architecture and §3.3 audio pipeline.
"""

from app.models.tts import TTSSynthesizeRequest, TTSSynthesizeResponse, Voice


class TTSService:
    async def synthesize(self, request: TTSSynthesizeRequest) -> TTSSynthesizeResponse:
        raise NotImplementedError

    async def get_voices(self, provider: str = "volcano", language: str = "zh") -> list[Voice]:
        raise NotImplementedError

    async def get_audio(self, audio_id: str) -> bytes:
        raise NotImplementedError

    async def delete(self, audio_id: str) -> None:
        raise NotImplementedError
