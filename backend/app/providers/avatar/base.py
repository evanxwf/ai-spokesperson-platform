"""
Abstract base class for digital human / avatar providers.
See TECH_SPEC §4 digital human service.
"""

from abc import ABC, abstractmethod


class AvatarProvider(ABC):
    @abstractmethod
    async def create_video(self, audio_url: str, avatar_id: str, background_config: dict, **kwargs) -> str:
        """Create a digital human video. Returns the provider-side video ID."""
        pass

    @abstractmethod
    async def get_video_status(self, video_id: str) -> dict:
        """Get video generation status. Returns dict with status, video_url, etc."""
        pass

    @abstractmethod
    async def wait_for_completion(self, video_id: str, poll_interval: int = 5, max_wait: int = 300) -> str:
        """Poll until video is complete. Returns final video URL."""
        pass

    @abstractmethod
    async def list_avatars(self) -> list[dict]:
        """List available avatars from this provider."""
        pass

    @abstractmethod
    def calculate_cost(self, duration_seconds: float) -> float:
        """Calculate cost in CNY based on video duration."""
        pass
