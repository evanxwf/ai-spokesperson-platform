import logging
from app.database import async_session
from app.models.db_models import DigitalHumanVideo
from app.services.digital_human_service import DigitalHumanService

logger = logging.getLogger("ai-spokesperson")

async def run_digital_human(job_id: str, image_url: str, script_text: str, voice_id: str):
    async with async_session() as db:
        row = await db.get(DigitalHumanVideo, job_id)
        if row is None:
            return
        row.status = "processing"
        await db.commit()
    try:
        svc = DigitalHumanService()
        result = await svc.generate(job_id=job_id, image_url=image_url,
                                    script_text=script_text, voice_id=voice_id)
    except Exception as e:
        logger.exception("run_digital_human 失败 job_id=%s", job_id)
        result = {"status": "failed", "error_message": str(e)[:500]}
    async with async_session() as db:
        row = await db.get(DigitalHumanVideo, job_id)
        if row is None:
            return
        row.status = result["status"]
        row.error_message = result.get("error_message")
        row.audio_url = result.get("audio_url")
        row.video_url = result.get("video_url")
        row.did_talk_id = result.get("did_talk_id")
        row.cost = result.get("cost", 0.0)
        await db.commit()
