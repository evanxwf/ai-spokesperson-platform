"""Mock avatar provider：返回占位视频 URL，供无 key 开发。"""
from app.providers.avatar.base import AvatarProvider


class MockAvatarProvider(AvatarProvider):
    async def create_video(self, audio_url: str, avatar_id: str, background_config: dict | None = None, **kwargs) -> str:
        return "mock_talk_0001"

    async def get_video_status(self, video_id: str) -> dict:
        return {"status": "done", "result_url": "https://mock.local/digital-human/mock.mp4"}

    async def wait_for_completion(self, video_id: str, poll_interval: int = 5, max_wait: int = 300) -> str:
        return "https://mock.local/digital-human/mock.mp4"

    async def list_avatars(self) -> list[dict]:
        return []

    def calculate_cost(self, duration_seconds: float) -> float:
        return 0.0
