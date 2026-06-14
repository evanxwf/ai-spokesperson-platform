"""CosyVoice (DashScope) TTS provider。"""
import asyncio
from app.models.tts import Voice
from app.providers.tts.base import TTSProvider

_VOICES = [
    ("longxiaochun", "龙小淳", "female"),
    ("longxiaoxia", "龙小夏", "female"),
    ("longwan", "龙婉", "female"),
    ("longcheng", "龙橙", "male"),
    ("longhua", "龙华", "male"),
]

class CosyVoiceTTS(TTSProvider):
    def __init__(self, api_key: str, model: str = "cosyvoice-v1", default_voice: str = "longxiaochun"):
        self.api_key = api_key
        self.model = model
        self.default_voice = default_voice

    async def synthesize(self, text: str, voice_id: str, speed: float = 1.0, **kwargs) -> bytes:
        import dashscope
        from dashscope.audio.tts_v2 import SpeechSynthesizer

        def _run() -> bytes:
            dashscope.api_key = self.api_key  # SDK 用全局 key（单 key 项目可接受）
            synth = SpeechSynthesizer(model=self.model, voice=voice_id or self.default_voice)
            audio = synth.call(text)
            if not audio:
                raise RuntimeError("CosyVoice 未返回音频")
            return audio

        return await asyncio.to_thread(_run)

    async def get_voices(self, language: str = "zh") -> list[Voice]:
        return [Voice(id=v, name=n, provider="cosyvoice", gender=g, style="", language="zh") for v, n, g in _VOICES]

    def calculate_cost(self, text_length: int) -> float:
        return round(text_length / 10000 * 2, 4)  # 约 ¥2/万字（实现时核实官方价）
