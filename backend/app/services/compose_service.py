"""
Video composition service.
FFmpeg-based video layering and rendering engine.
See TECH_SPEC §6.2 FFmpeg composition MVP.
"""

from app.models.video import VideoCompositionConfig, VideoComposeResponse


class ComposeService:
    async def compose(self, config: VideoCompositionConfig) -> VideoComposeResponse:
        raise NotImplementedError

    async def get_video(self, video_id: str) -> VideoComposeResponse:
        raise NotImplementedError

    async def download(self, video_id: str) -> str:
        """Returns local file path or stream URL."""
        raise NotImplementedError
