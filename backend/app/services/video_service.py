"""
Video creation service — orchestrates the 5-step pipeline for single video jobs.
Runs asynchronously via asyncio background tasks (Celery replacement for MVP).
"""

import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session
from app.models.db_models import VideoJob as VideoJobORM
from app.models.video import VideoCreateRequest, VideoCreateResponse
from app.models.tts import TTSSynthesizeRequest
from app.services.tts_service import TTSService
from app.services.compose_service import ComposeService

logger = logging.getLogger("ai-spokesperson")
_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"

# Progress percentages for each pipeline step
PROGRESS_MAP = {
    "pending": 0,
    "script_generating": 5,
    "tts_synthesizing": 20,
    "avatar_rendering": 45,
    "subtitle_generating": 70,
    "video_composing": 90,
    "completed": 100,
    "failed": 0,
}


class VideoService:

    async def create_and_run(self, request: VideoCreateRequest, user_id: str | None = None) -> VideoCreateResponse:
        """Create a VideoJob record and start the pipeline in the background."""
        job_id = await self._create_job(request, user_id)
        # Fire-and-forget the pipeline in the background
        asyncio.create_task(self._run_pipeline(job_id, request))
        return VideoCreateResponse(id=job_id, status="pending", message="任务已创建，正在排队处理")

    async def get_status(self, job_id: str) -> dict:
        """Return the current status and progress of a video job."""
        async with async_session() as db:
            result = await db.execute(
                select(VideoJobORM).where(VideoJobORM.id == job_id)
            )
            job = result.scalar_one_or_none()
            if not job:
                raise ValueError(f"Video job not found: {job_id}")
            return {
                "id": job.id,
                "status": job.status,
                "progress": job.progress or 0.0,
                "audio_url": job.audio_url,
                "avatar_video_url": job.avatar_video_url,
                "subtitle_url": job.subtitle_url,
                "final_video_url": job.final_video_url,
                "cover_image_url": job.cover_image_url,
                "error_message": job.error_message,
                "cost_total": job.cost_total or 0.0,
                "created_at": job.created_at.isoformat() if job.created_at else None,
                "completed_at": job.completed_at.isoformat() if job.completed_at else None,
            }

    # ------------------------------------------------------------------
    # Pipeline steps
    # ------------------------------------------------------------------

    async def _create_job(self, request: VideoCreateRequest, user_id: str | None = None) -> str:
        """Insert a new VideoJob row and return its ID."""
        import uuid as _uuid

        uid = user_id or _DEFAULT_USER_ID
        job_id = str(_uuid.uuid4())
        now = datetime.now(timezone.utc)

        async with async_session() as db:
            job = VideoJobORM(
                id=job_id,
                user_id=uid,
                status="pending",
                priority=5,
                progress=0.0,
                script_config={
                    "script_content": request.script_content,
                    "script_title": request.script_title,
                },
                tts_config={
                    "voice_id": request.voice_id,
                    "voice_name": request.voice_name,
                    "voice_provider": request.voice_provider,
                    "speed": request.voice_speed,
                    "pitch": request.voice_pitch,
                    "emotion": request.emotion_style,
                    "pause_config": request.pause_config.model_dump(),
                },
                avatar_config={
                    "avatar_id": request.avatar_id,
                    "avatar_name": request.avatar_name,
                },
                template_config={
                    "template_id": request.template_id,
                    "template_name": request.template_name,
                    "title": request.template_title,
                    "subtitle": request.template_subtitle,
                    "primary_color": request.template_primary_color,
                    "background": request.background.model_dump(),
                    "bgm_url": request.bgm_url,
                    "bgm_name": request.bgm_name,
                    "sticker_ids": request.sticker_ids,
                },
                created_at=now,
                updated_at=now,
            )
            db.add(job)
            await db.commit()
            logger.info("Created VideoJob %s", job_id)

        return job_id

    async def _run_pipeline(self, job_id: str, request: VideoCreateRequest):
        """Execute the 5-step pipeline, updating DB status as we go."""
        try:
            # Step 1: Script is already prepared (from wizard)
            await self._update_status(job_id, "script_generating", 5)
            await asyncio.sleep(0.3)  # brief transition
            logger.info("[%s] Step 1/5: Script ready", job_id)

            # Step 2: TTS synthesis (REAL call)
            await self._update_status(job_id, "tts_synthesizing", 20)
            logger.info("[%s] Step 2/5: Starting TTS synthesis", job_id)

            tts_service = TTSService()
            tts_result = await tts_service.synthesize(TTSSynthesizeRequest(
                text=request.script_content,
                voice_id=request.voice_id,
                provider=request.voice_provider,
                speed=request.voice_speed,
                pitch=request.voice_pitch,
                emotion=request.emotion_style,
                pause_config=request.pause_config.model_dump(),
            ))
            tts_audio_id = tts_result.id

            await self._update_status(
                job_id, "tts_synthesizing", 40,
                audio_url=tts_result.audio_url,
                cost=tts_result.cost,
            )
            logger.info("[%s] Step 2/5: TTS complete — duration %.1fs", job_id, tts_result.duration)

            # Step 3: Avatar rendering (STUB — AI integration by another colleague)
            await self._update_status(job_id, "avatar_rendering", 45)
            logger.info("[%s] Step 3/5: Avatar rendering (stub — pending AI integration)", job_id)
            await asyncio.sleep(0.5)
            await self._update_status(job_id, "avatar_rendering", 65)
            logger.info("[%s] Step 3/5: Avatar rendering stub complete", job_id)

            # Step 4: Subtitle generation (STUB — local implementation by another colleague)
            await self._update_status(job_id, "subtitle_generating", 70)
            logger.info("[%s] Step 4/5: Subtitle generation (stub — pending implementation)", job_id)
            await asyncio.sleep(0.5)
            await self._update_status(job_id, "subtitle_generating", 85)
            logger.info("[%s] Step 4/5: Subtitle generation stub complete", job_id)

            # Step 5: Video composition (FFmpeg)
            await self._update_status(job_id, "video_composing", 90)
            logger.info("[%s] Step 5/5: Starting FFmpeg video composition", job_id)

            audio_bytes = await tts_service.get_audio(tts_audio_id)
            compose_svc = ComposeService()
            final_url = await compose_svc.compose(
                job_id=job_id,
                audio_bytes=audio_bytes,
                title=request.script_title or request.template_title or "AI 口播视频",
                body=request.script_content,
                bg_color=request.template_primary_color or "#1a1a2e",
            )

            await self._update_status(
                job_id, "video_composing", 100,
                final_video_url=final_url,
            )
            logger.info("[%s] Step 5/5: Video composition complete", job_id)

            # Mark completed
            await self._update_status(job_id, "completed", 100, completed=True)
            logger.info("[%s] Pipeline complete → %s", job_id, final_url)

        except Exception as exc:
            logger.error("[%s] Pipeline failed: %s %s", job_id, type(exc).__name__, exc)
            import traceback
            traceback.print_exc()
            await self._update_status(job_id, "failed", PROGRESS_MAP["failed"], error=f"{type(exc).__name__}: {exc}")

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    async def _update_status(
        self,
        job_id: str,
        status: str,
        progress: float,
        audio_url: str | None = None,
        final_video_url: str | None = None,
        cost: float = 0.0,
        error: str | None = None,
        completed: bool = False,
    ):
        """Update a VideoJob row with new status and progress."""
        async with async_session() as db:
            result = await db.execute(
                select(VideoJobORM).where(VideoJobORM.id == job_id)
            )
            job = result.scalar_one_or_none()
            if not job:
                logger.warning("VideoJob %s not found for status update", job_id)
                return

            job.status = status
            job.progress = progress
            job.updated_at = datetime.now(timezone.utc)

            if audio_url:
                job.audio_url = audio_url
            if final_video_url:
                job.final_video_url = final_video_url
            if cost:
                job.cost_total = (job.cost_total or 0.0) + cost
            if error:
                job.error_message = error
            if completed:
                job.completed_at = datetime.now(timezone.utc)

            await db.commit()
