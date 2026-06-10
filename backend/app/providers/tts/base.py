"""
Abstract base class for TTS providers.
See TECH_SPEC §3.2 multi-provider architecture.
"""

from abc import ABC, abstractmethod
from app.models.tts import Voice


class TTSProvider(ABC):
    @abstractmethod
    async def synthesize(self, text: str, voice_id: str, speed: float = 1.0, **kwargs) -> bytes:
        """Synthesize speech and return audio bytes (MP3/WAV)."""
        pass

    @abstractmethod
    async def get_voices(self, language: str = "zh") -> list[Voice]:
        pass

    @abstractmethod
    def calculate_cost(self, text_length: int) -> float:
        """Calculate cost in CNY based on text length."""
        pass
