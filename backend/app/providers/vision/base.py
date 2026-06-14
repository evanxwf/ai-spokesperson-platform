"""
Abstract base class for Vision providers (multi-modal image/frame analysis).
"""

from abc import ABC, abstractmethod


class VisionProvider(ABC):
    @abstractmethod
    async def analyze_frames(self, image_urls: list[str], prompt: str) -> str: ...
