"""
Celery worker entry point.
Start with: celery -A celery_worker worker --loglevel=info -Q llm,tts,avatar,compute
See TECH_SPEC §7.3 concurrency configuration.
"""

from celery import Celery

from app.config import settings

celery_app = Celery(
    "ai_spokesperson",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Shanghai",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
)

# Task routing (TECH_SPEC §7.3)
celery_app.conf.task_routes = {
    "app.tasks.video_pipeline.generate_script_task": {"queue": "llm"},
    "app.tasks.video_pipeline.synthesize_tts_task": {"queue": "tts"},
    "app.tasks.video_pipeline.render_avatar_task": {"queue": "avatar"},
    "app.tasks.video_pipeline.generate_subtitle_task": {"queue": "compute"},
    "app.tasks.video_pipeline.compose_video_task": {"queue": "compute"},
    "app.tasks.video_pipeline.process_batch_job": {"queue": "compute"},
}

# Auto-discover tasks
celery_app.autodiscover_tasks(["app.tasks"])
