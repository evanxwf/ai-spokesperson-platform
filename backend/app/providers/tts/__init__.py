from app.providers.tts.base import TTSProvider
from app.providers.tts.volcano import VolcanoTTS
from app.providers.tts.elevenlabs import ElevenLabsTTS
from app.providers.tts.mock import MockTTS
from app.config import settings


class TTSFactory:
    @classmethod
    def get_provider(cls, provider_name: str) -> TTSProvider:
        if provider_name == "volcano":
            return VolcanoTTS(
                app_id=settings.VOLCANO_APP_ID,
                token=settings.VOLCANO_TOKEN,
                ws_url=settings.VOLCANO_TTS_WS_URL,
            )
        if provider_name == "elevenlabs":
            return ElevenLabsTTS(api_key=settings.ELEVENLABS_API_KEY)
        if provider_name == "cosyvoice":
            from app.providers.tts.dashscope import CosyVoiceTTS
            return CosyVoiceTTS(api_key=settings.QWEN_API_KEY, model=settings.TTS_MODEL,
                                default_voice=settings.DEFAULT_TTS_VOICE)
        return MockTTS()
