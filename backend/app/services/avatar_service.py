"""
Avatar / digital human service.
Manages avatar library and orchestrates digital human video generation.
See TECH_SPEC §4.3 HeyGen API integration and §4.4 avatar management.
"""

from app.models.avatar import Avatar, AvatarVideoRequest, AvatarVideoResponse


class AvatarService:
    async def list_avatars(
        self,
        provider: str | None = None,
        gender: str | None = None,
        style: str | None = None,
    ) -> list[Avatar]:
        raise NotImplementedError

    async def get_avatar(self, avatar_id: str) -> Avatar:
        raise NotImplementedError

    async def create_video(self, request: AvatarVideoRequest) -> AvatarVideoResponse:
        raise NotImplementedError

    async def get_video_status(self, video_id: str) -> AvatarVideoResponse:
        raise NotImplementedError
