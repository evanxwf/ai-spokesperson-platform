from app.providers.avatar.base import AvatarProvider
from app.providers.avatar.heygen import HeyGenProvider
from app.providers.avatar.did import DIDProvider

from app.config import settings


def get_avatar_provider():
    if settings.DID_API_KEY and settings.DID_API_KEY not in ("", "sk-xxx"):
        return DIDProvider(api_key=settings.DID_API_KEY, base_url=settings.DID_BASE_URL)
    from app.providers.avatar.mock import MockAvatarProvider
    return MockAvatarProvider()
