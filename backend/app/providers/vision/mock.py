"""
Mock Vision provider — returns a realistic mock visual summary without calling real APIs.
Used during development until real Vision API integration is complete.
"""

from app.providers.vision.base import VisionProvider


class MockVisionProvider(VisionProvider):
    async def analyze_frames(self, image_urls: list[str], prompt: str) -> str:
        return (
            "画面要点：主播手持火锅底料特写；字幕『立减20』；"
            "厨房暖色背景；产品包装正面展示。"
        )
