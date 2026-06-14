"""
Mock ASR provider — returns a realistic mock transcript without calling real APIs.
Used during development until real ASR API integration is complete.
"""

from app.providers.asr.base import ASRProvider, Transcript


class MockASRProvider(ASRProvider):
    async def transcribe(self, file_url: str, language_hints: list[str] | None = None) -> Transcript:
        return Transcript(
            text="家人们这款火锅底料真的绝了，今天下单立减二十块。",
            segments=[
                {"begin_ms": 0, "end_ms": 2500, "text": "家人们这款火锅底料真的绝了"},
                {"begin_ms": 2500, "end_ms": 5000, "text": "今天下单立减二十块"},
            ],
        )
