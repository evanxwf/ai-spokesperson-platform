from app.config import settings
from app.providers.vision.base import VisionProvider
from app.providers.vision.mock import MockVisionProvider


def get_vision_provider() -> VisionProvider:
    if settings.QWEN_API_KEY and settings.QWEN_API_KEY not in ("", "sk-xxx"):
        from app.providers.vision.dashscope import DashScopeVisionProvider
        return DashScopeVisionProvider(
            api_key=settings.QWEN_API_KEY,
            base_url=settings.QWEN_BASE_URL,
            model=settings.VISION_MODEL,
        )
    return MockVisionProvider()
