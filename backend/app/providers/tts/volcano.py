"""
Volcano Engine (ByteDance) TTS provider.
Best Chinese speech quality.
See TECH_SPEC §3.2 VolcanoTTS implementation.
"""

from app.providers.tts.base import TTSProvider
from app.models.tts import Voice


class VolcanoTTS(TTSProvider):
    VOICE_MAP = {
        "zh_female_qingxin": {"name": "清新女声", "gender": "female", "style": "清新"},
        "zh_female_warm": {"name": "温暖女声", "gender": "female", "style": "温柔"},
        "zh_male_professional": {"name": "专业男声", "gender": "male", "style": "专业"},
        "zh_male_energetic": {"name": "活力男声", "gender": "male", "style": "热情"},
    }

    def __init__(self, app_id: str, token: str, ws_url: str):
        self.app_id = app_id
        self.token = token
        self.ws_url = ws_url

    async def synthesize(self, text: str, voice_id: str, speed: float = 1.0, **kwargs) -> bytes:
        raise NotImplementedError

    async def get_voices(self, language: str = "zh") -> list[Voice]:
        raise NotImplementedError

    def calculate_cost(self, text_length: int) -> float:
        raise NotImplementedError
