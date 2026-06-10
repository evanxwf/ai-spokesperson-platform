"""
ElevenLabs TTS provider.
Best English speech quality, supports voice cloning.
See TECH_SPEC §3.2 ElevenLabsTTS implementation.
"""

from app.providers.tts.base import TTSProvider
from app.models.tts import Voice


class ElevenLabsTTS(TTSProvider):
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.base_url = "https://api.elevenlabs.io/v1"

    async def synthesize(self, text: str, voice_id: str, speed: float = 1.0, **kwargs) -> bytes:
        raise NotImplementedError

    async def get_voices(self, language: str = "zh") -> list[Voice]:
        raise NotImplementedError

    def calculate_cost(self, text_length: int) -> float:
        raise NotImplementedError
