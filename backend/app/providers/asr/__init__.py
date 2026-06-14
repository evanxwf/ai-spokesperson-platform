from app.config import settings
from app.providers.asr.base import ASRProvider, Transcript
from app.providers.asr.mock import MockASRProvider


def get_asr_provider() -> ASRProvider:
    if settings.QWEN_API_KEY and settings.QWEN_API_KEY not in ("", "sk-xxx"):
        from app.providers.asr.dashscope import DashScopeASRProvider
        return DashScopeASRProvider(api_key=settings.QWEN_API_KEY, model=settings.ASR_MODEL)
    return MockASRProvider()
