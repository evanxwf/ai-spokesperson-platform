"""
视频解析异步 runner：真实帧上传 + DB 写入 + 后台执行。

由 API 端点通过 asyncio.create_task() 投递。
"""

import os
import tempfile
import logging

import httpx
from app.database import async_session
from app.models.db_models import VideoAnalysis
from app.core.media import extract_keyframes
from app.core.storage import get_storage
from app.config import settings
from app.services.video_analysis_service import VideoAnalysisService

logger = logging.getLogger("ai-spokesperson")


async def _download_and_extract_frames(video_url: str, max_frames: int) -> list[str]:
    """下载视频 → 抽帧 → 上传到对象存储，返回帧公开 URL 列表。

    使用 TemporaryDirectory 上下文管理器，确保临时文件用完即删，不泄漏。
    """
    storage = get_storage()
    with tempfile.TemporaryDirectory() as d:
        src = os.path.join(d, "v.mp4")
        async with httpx.AsyncClient(timeout=60) as c:
            r = await c.get(video_url)
            r.raise_for_status()
            with open(src, "wb") as f:
                f.write(r.content)
        frames = await extract_keyframes(
            src, d,
            max_frames=max_frames,
            scene_threshold=settings.VIDEO_ANALYSIS_SCENE_THRESHOLD,
        )
        urls = []
        for i, fp in enumerate(frames):
            with open(fp, "rb") as f:
                key = f"frames/{os.path.basename(d)}/frame_{i:03d}.jpg"
                urls.append(await storage.upload(key, f.read(), content_type="image/jpeg"))
        return urls


async def run_analysis(
    analysis_id: str,
    video_id: str,
    video_url: str,
    duration: int,
    user_id: str,
):
    """后台任务：执行解析并把结果写回 video_analysis 行。"""
    # 第一段 DB 写入：标记为 processing
    async with async_session() as db:
        row = await db.get(VideoAnalysis, analysis_id)
        if row is None:
            logger.warning("run_analysis: analysis_id=%s 不存在，跳过", analysis_id)
            return
        row.status = "processing"
        await db.commit()

    # 执行解析（provider 从环境自动选择）。顶层兜底：异常也写 failed，
    # 避免 DB 卡在 processing 以及后台任务抛出未处理异常。
    try:
        svc = VideoAnalysisService(frame_extractor=_download_and_extract_frames)
        result = await svc.analyze(
            video_id=video_id,
            video_url=video_url,
            duration=duration,
            user_id=user_id,
        )
    except Exception as e:
        logger.exception("run_analysis 失败 analysis_id=%s", analysis_id)
        result = {"status": "failed", "error_message": str(e)[:500]}

    # 第二段 DB 写入：把结果回写
    async with async_session() as db:
        row = await db.get(VideoAnalysis, analysis_id)
        if row is None:
            logger.warning("run_analysis: analysis_id=%s 写回时不存在", analysis_id)
            return
        row.status = result["status"]
        row.error_message = result.get("error_message")
        row.transcript = result.get("transcript")
        row.visual_summary = result.get("visual_summary")
        row.parsed_script = result.get("parsed_script")
        row.cost = result.get("cost", 0.0)
        await db.commit()
        logger.info("run_analysis 完成: analysis_id=%s status=%s", analysis_id, row.status)
