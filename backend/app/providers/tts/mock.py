"""
Mock TTS provider for development and integration testing.
Generates simple sine-wave WAV audio as placeholder.
See TECH_SPEC §3.2 multi-provider architecture.
"""

import io
import struct
import math
import wave
from app.models.tts import Voice
from app.providers.tts.base import TTSProvider


SAMPLE_RATE = 24000
SAMPLE_WIDTH = 2  # 16-bit
NUM_CHANNELS = 1


def _generate_sine_wav(text: str, speed: float = 1.0) -> bytes:
    """Generate a simple sine-wave WAV file.
    Different frequencies per character to make it sound varied.
    Duration scaled by text length and speed.
    """
    base_duration = max(0.5, len(text) * 0.08 / speed)
    frequency = 220 + (len(text) % 20) * 15  # vary pitch by text length
    num_samples = int(SAMPLE_RATE * base_duration)

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(NUM_CHANNELS)
        wf.setsampwidth(SAMPLE_WIDTH)
        wf.setframerate(SAMPLE_RATE)
        for i in range(num_samples):
            t = i / SAMPLE_RATE
            # Mix fundamental + harmonic for a slightly richer tone
            sample = 0.6 * math.sin(2 * math.pi * frequency * t) \
                   + 0.3 * math.sin(4 * math.pi * frequency * t) \
                   + 0.1 * math.sin(6 * math.pi * frequency * t)
            # Apply envelope (fade in/out)
            env = min(1.0, t / 0.05) * min(1.0, (base_duration - t) / 0.08)
            sample *= env * 0.7
            sample_int = int(sample * 32767)
            sample_int = max(-32768, min(32767, sample_int))
            wf.writeframes(struct.pack("<h", sample_int))
    buf.seek(0)
    return buf.read()


class MockTTS(TTSProvider):
    """Mock TTS provider that generates synthetic audio for development."""

    VOICE_MAP = {
        "zh_female_gentle": {
            "name": "温柔女声",
            "gender": "female",
            "style": "温柔",
            "language": "zh",
            "description": "温柔甜美，适合美妆和生活方式",
        },
        "zh_female_energetic": {
            "name": "活力女声",
            "gender": "female",
            "style": "热情",
            "language": "zh",
            "description": "充满能量，适合促销和种草",
        },
        "zh_female_professional": {
            "name": "专业女声",
            "gender": "female",
            "style": "平稳",
            "language": "zh",
            "description": "沉稳大气，适合商务和知识",
        },
        "zh_male_magnetic": {
            "name": "磁性男声",
            "gender": "male",
            "style": "平稳",
            "language": "zh",
            "description": "低沉有磁性，适合高端产品",
        },
        "zh_male_sunny": {
            "name": "阳光男声",
            "gender": "male",
            "style": "热情",
            "language": "zh",
            "description": "年轻有朝气，适合运动和科技",
        },
        "zh_male_calm": {
            "name": "沉稳男声",
            "gender": "male",
            "style": "严肃",
            "language": "zh",
            "description": "成熟稳重，适合财经和房产",
        },
    }

    async def synthesize(
        self, text: str, voice_id: str, speed: float = 1.0, **kwargs
    ) -> bytes:
        if voice_id not in self.VOICE_MAP:
            voice_id = "zh_female_professional"
        return _generate_sine_wav(text, speed)

    async def get_voices(self, language: str = "zh") -> list[Voice]:
        return [
            Voice(
                id=vid,
                name=info["name"],
                provider="mock",
                gender=info["gender"],
                style=info["style"],
                language=info["language"],
                preview_url=f"/api/v1/static/voices/{vid}.mp3",
            )
            for vid, info in self.VOICE_MAP.items()
            if info["language"] == language
        ]

    def calculate_cost(self, text_length: int) -> float:
        return 0.0
