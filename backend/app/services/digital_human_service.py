"""
DigitalHumanService — 数字人视频生成核心编排服务。

五步流程：护栏 → TTS 合成 → 上传音频 → D-ID 生成视频 → 下载并上传视频。
所有 provider 均支持依赖注入，便于测试使用 mock。
"""

import asyncio
import logging
import httpx

from app.config import settings
from app.core.storage import get_storage
from app.providers.tts import TTSFactory
from app.providers.avatar import get_avatar_provider

logger = logging.getLogger("ai-spokesperson")


async def _default_video_fetcher(url: str) -> bytes:
    """下载 D-ID 生成的视频。D-ID 视频在美国 S3，国内下载不稳定，
    故用较长超时 + 重试缓解 ReadTimeout。"""
    last_err: Exception | None = None
    for attempt in range(3):
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(300.0, connect=30.0)) as c:
                r = await c.get(url)
                r.raise_for_status()
                return r.content
        except (httpx.ReadTimeout, httpx.ConnectError, httpx.RemoteProtocolError, httpx.PoolTimeout) as e:
            last_err = e
            logger.warning("下载 D-ID 视频失败(第%d次重试): %s", attempt + 1, e)
            await asyncio.sleep(3)
    raise last_err if last_err else RuntimeError("下载 D-ID 视频失败")


class DigitalHumanService:
    def __init__(self, tts=None, avatar=None, storage=None, video_fetcher=None):
        self.tts = tts or TTSFactory.get_provider("cosyvoice")
        self.avatar = avatar or get_avatar_provider()
        self.storage = storage or get_storage()
        self._fetch = video_fetcher or _default_video_fetcher

    async def generate(
        self, job_id: str, image_url: str, script_text: str, voice_id: str
    ) -> dict:
        # 0. 护栏：口播稿超长拒绝
        if len(script_text) > settings.DIGITAL_HUMAN_MAX_SCRIPT_LEN:
            return {
                "status": "failed",
                "error_message": f"口播稿过长（>{settings.DIGITAL_HUMAN_MAX_SCRIPT_LEN}字）",
            }

        try:
            # 1. TTS 合成音频
            audio_bytes = await self.tts.synthesize(script_text, voice_id)

            # 2. 上传音频到对象存储
            audio_url = await self.storage.upload(
                f"dh-audio/{job_id}.mp3", audio_bytes, content_type="audio/mpeg"
            )

            # 3. 提交 D-ID 视频生成任务
            talk_id = await self.avatar.create_video(
                audio_url=audio_url, avatar_id=image_url, source_url=image_url
            )

            # 4. 轮询等待视频完成，获取下载 URL
            did_url = await self.avatar.wait_for_completion(
                talk_id, max_wait=settings.DID_MAX_WAIT_S
            )

            # 5. 下载并上传视频到对象存储
            video_bytes = await self._fetch(did_url)
            video_url = await self.storage.upload(
                f"dh-video/{job_id}.mp4", video_bytes, content_type="video/mp4"
            )

            cost = self.tts.calculate_cost(len(script_text))

            return {
                "status": "completed",
                "audio_url": audio_url,
                "video_url": video_url,
                "did_talk_id": talk_id,
                "cost": cost,
            }

        except Exception as e:
            logger.exception("数字人视频生成失败 job_id=%s", job_id)
            return {
                "status": "failed",
                "error_message": str(e)[:500],
            }
