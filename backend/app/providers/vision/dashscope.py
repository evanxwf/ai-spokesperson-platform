"""
DashScope Vision provider using Qwen-VL via OpenAI-compatible endpoint.
image_urls must be publicly accessible URLs (e.g. MinIO public URLs).
"""

from openai import AsyncOpenAI

from app.providers.vision.base import VisionProvider


class DashScopeVisionProvider(VisionProvider):
    """qwen-vl-max 多模态图像分析，通过 DashScope 的 OpenAI 兼容端点调用。"""

    def __init__(self, api_key: str, base_url: str, model: str = "qwen-vl-max"):
        self.client = AsyncOpenAI(api_key=api_key, base_url=base_url)
        self.model = model

    async def analyze_frames(self, image_urls: list[str], prompt: str) -> str:
        content = [{"type": "image_url", "image_url": {"url": u}} for u in image_urls]
        content.append({"type": "text", "text": prompt})
        resp = await self.client.chat.completions.create(
            model=self.model,
            messages=[{"role": "user", "content": content}],
        )
        return resp.choices[0].message.content or ""
