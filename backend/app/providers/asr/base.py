"""
Abstract base class for ASR (Automatic Speech Recognition) providers.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass
class Transcript:
    text: str
    segments: list[dict] = field(default_factory=list)  # [{begin_ms, end_ms, text}]


class ASRProvider(ABC):
    @abstractmethod
    async def transcribe(
        self, file_url: str, language_hints: list[str] | None = None
    ) -> Transcript: ...
