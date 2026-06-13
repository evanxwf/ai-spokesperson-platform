import httpx
from typing import Optional
from pydantic import BaseModel
from app.config import settings


class ExtractedContent(BaseModel):
    id: str
    source_url: str
    source_platform: str = "douyin"
    video_info: dict
    voiceover_text: str = ""
    subtitle_text: str = ""
    extracted_at: str


class JZLProvider:
    """极致了数据 API 封装"""

    def __init__(self):
        self.base_url = getattr(settings, "JZL_API_BASE_URL", "https://api.jzl.com")
        self.api_key = getattr(settings, "JZL_API_KEY", "")

    async def extract(self, url: str) -> ExtractedContent:
        """调用极致了 API 提取短视频文案"""
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{self.base_url}/v1/video/extract",
                json={"url": url},
                headers={"Authorization": f"Bearer {self.api_key}"},
            )

            if resp.status_code == 404:
                raise ValueError("视频不存在或已删除")
            if resp.status_code != 200:
                raise RuntimeError(f"极致了 API 返回错误: {resp.status_code}")

            raw = resp.json()
            return self._parse_response(raw, url)

    def _parse_response(self, raw: dict, source_url: str) -> ExtractedContent:
        """字段映射 + 缺失容错"""
        data = raw.get("data", raw)
        video = data.get("video_info", {})

        return ExtractedContent(
            id=data.get("video_id", ""),
            source_url=source_url,
            source_platform="douyin",
            video_info={
                "title": video.get("title", ""),
                "description": video.get("description", ""),
                "hashtags": self._normalize_tags(video.get("hashtags", [])),
                "duration": video.get("duration", 0),
                "cover_url": video.get("cover_url", ""),
            },
            voiceover_text=data.get("voiceover_text", ""),
            subtitle_text=data.get("subtitle_text", ""),
            extracted_at=data.get("extracted_at", ""),
        )

    @staticmethod
    def _normalize_tags(tags: list) -> list:
        """统一话题标签格式：确保每个标签有 # 前缀"""
        result = []
        for tag in tags:
            tag = tag.strip()
            if tag and not tag.startswith("#"):
                tag = f"#{tag}"
            result.append(tag)
        return result
