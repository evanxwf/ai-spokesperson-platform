"""
Application configuration management using pydantic-settings.
All settings are loaded from environment variables or .env file.
See TECH_SPEC Appendix B for the full environment variable reference.
"""

from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- App ---
    APP_NAME: str = "AI Spokesperson Platform"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = True
    SECRET_KEY: str = "change-me-to-a-random-string"

    # --- Logging ---
    LOG_DIR: str = "logs"
    LOG_LEVEL: str = "DEBUG"
    LOG_FILE_MAX_BYTES: int = 10 * 1024 * 1024  # 10 MB
    LOG_FILE_BACKUP_COUNT: int = 30

    # --- Admin ---
    ADMIN_SECRET_TOKEN: str = "dev-admin-token-16ch"

    # --- Database ---
    DATABASE_URL: str = "postgresql+asyncpg://postgres:1qaz2wsx@localhost:5432/ai_video"
    DATABASE_POOL_SIZE: int = 20
    DATABASE_MAX_OVERFLOW: int = 10

    # --- Redis ---
    REDIS_URL: str = "redis://localhost:6379/0"

    # --- Object Storage (MinIO) ---
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str = "minioadmin"
    MINIO_SECRET_KEY: str = "minioadmin"
    MINIO_BUCKET: str = "ai-video"
    MINIO_SECURE: bool = False

    # --- Object Storage (Aliyun OSS, production) ---
    OSS_ENDPOINT: str = ""
    OSS_ACCESS_KEY: str = ""
    OSS_SECRET_KEY: str = ""
    OSS_BUCKET: str = ""

    # --- LLM ---
    DEEPSEEK_API_KEY: str = ""
    DEEPSEEK_BASE_URL: str = "https://api.deepseek.com/v1"
    QWEN_API_KEY: str = ""
    QWEN_BASE_URL: str = "https://dashscope.aliyuncs.com/compatible-mode/v1"
    OPENAI_API_KEY: str = ""

    # --- 视频解析 (DashScope: ASR/视觉/融合复用 QWEN_API_KEY) ---
    DASHSCOPE_ASR_BASE_URL: str = "https://dashscope.aliyuncs.com/api/v1"  # 北京区 ASR
    ASR_MODEL: str = "paraformer-v2"
    VISION_MODEL: str = "qwen-vl-max"
    FUSION_MODEL: str = "qwen-max"
    VIDEO_ANALYSIS_MAX_DURATION_S: int = 300   # >5min 拒绝
    VIDEO_ANALYSIS_MAX_FRAMES: int = 12        # 抽帧封顶
    VIDEO_ANALYSIS_SCENE_THRESHOLD: float = 0.3

    # --- TTS ---
    VOLCANO_APP_ID: str = ""
    VOLCANO_TOKEN: str = ""
    VOLCANO_TTS_WS_URL: str = "wss://openspeech.bytedance.com/api/v1/tts/ws_binary"
    ELEVENLABS_API_KEY: str = ""

    # --- Digital Human / Avatar ---
    HEYGEN_API_KEY: str = ""
    DID_API_KEY: str = ""
    DID_BASE_URL: str = "https://api.d-id.com"
    TTS_MODEL: str = "cosyvoice-v1"
    DEFAULT_TTS_VOICE: str = "longxiaochun"
    DIGITAL_HUMAN_MAX_SCRIPT_LEN: int = 1000
    DIGITAL_HUMAN_IMAGE_MAX_MB: int = 10
    DID_MAX_WAIT_S: int = 300

    # --- Celery ---
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # --- Video Processing ---
    FFMPEG_PATH: str = "C:/Users/xuwf/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin/ffmpeg.exe"
    FFPROBE_PATH: str = "C:/Users/xuwf/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin/ffprobe.exe"

    # --- CORS ---
    CORS_ORIGINS: str = "http://localhost:18888,http://127.0.0.1:18888"

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


settings = Settings()
