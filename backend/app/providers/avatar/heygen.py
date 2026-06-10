"""
HeyGen digital human provider.
Best overall API maturity and lip-sync quality.
See TECH_SPEC §4.3 HeyGen API integration.
"""

from app.providers.avatar.base import AvatarProvider


class HeyGenProvider(AvatarProvider):
    BASE_URL = "https://api.heygen.com/v2"

    def __init__(self, api_key: str):
        self.api_key = api_key

    async def create_video(self, audio_url: str, avatar_id: str, background_config: dict, **kwargs) -> str:
        raise NotImplementedError

    async def get_video_status(self, video_id: str) -> dict:
        raise NotImplementedError

    async def wait_for_completion(self, video_id: str, poll_interval: int = 5, max_wait: int = 300) -> str:
        raise NotImplementedError

    async def list_avatars(self) -> list[dict]:
        raise NotImplementedError

    def calculate_cost(self, duration_seconds: float) -> float:
        raise NotImplementedError
