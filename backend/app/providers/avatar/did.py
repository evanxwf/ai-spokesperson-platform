"""
D-ID digital human provider.
Photo-driven, simple integration, lower cost fallback.
See TECH_SPEC §4.2 provider comparison.
"""

import asyncio
import base64
import httpx
from app.providers.avatar.base import AvatarProvider


class DIDProvider(AvatarProvider):
    """D-ID talks API：图片 + 音频 → 说话视频。"""

    def __init__(self, api_key: str, base_url: str = "https://api.d-id.com"):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        # D-ID Basic 认证：明文 "username:password" 需 base64 编码；已编码的则直接用
        auth_value = base64.b64encode(api_key.encode()).decode() if ":" in api_key else api_key
        self._headers = {"Authorization": f"Basic {auth_value}", "Content-Type": "application/json"}

    async def create_video(self, audio_url: str, avatar_id: str, background_config: dict | None = None, **kwargs) -> str:
        source_url = kwargs.get("source_url") or avatar_id  # avatar_id 此处为数字人图片 URL
        async with httpx.AsyncClient(timeout=30) as c:
            r = await c.post(
                f"{self.base_url}/talks",
                headers=self._headers,
                json={"source_url": source_url, "script": {"type": "audio", "audio_url": audio_url}},
            )
            r.raise_for_status()
            return r.json()["id"]

    async def get_video_status(self, video_id: str) -> dict:
        async with httpx.AsyncClient(timeout=30) as c:
            r = await c.get(f"{self.base_url}/talks/{video_id}", headers=self._headers)
            r.raise_for_status()
            return r.json()

    async def wait_for_completion(self, video_id: str, poll_interval: int = 5, max_wait: int = 300) -> str:
        waited = 0
        while waited < max_wait:
            s = await self.get_video_status(video_id)
            st = s.get("status")
            if st == "done":
                return s["result_url"]
            if st in ("error", "rejected"):
                raise RuntimeError(f"D-ID 生成失败: {s.get('error') or st}")
            await asyncio.sleep(poll_interval)
            waited += poll_interval
        raise RuntimeError("D-ID 生成超时")

    async def list_avatars(self) -> list[dict]:
        return []

    def calculate_cost(self, duration_seconds: float) -> float:
        return round(duration_seconds * 0.1, 2)  # 约 ¥0.1/秒（实现时核实官方价）
