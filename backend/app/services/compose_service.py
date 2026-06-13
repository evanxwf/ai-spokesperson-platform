"""
Video composition service — uses FFmpeg to compose a simple MP4
from TTS audio + background colour.
"""

import asyncio
import logging
import os
import struct
import tempfile

from app.config import settings

logger = logging.getLogger("ai-spokesperson")

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "..", "static", "videos")


class ComposeService:
    """Minimal FFmpeg-based video composer for MVP end-to-end flow."""

    async def compose(
        self,
        job_id: str,
        audio_bytes: bytes,
        title: str,
        body: str,
        bg_color: str = "#1a1a2e",
    ) -> str:
        """
        Compose a 1080x1920 MP4 with:
        - solid-colour background
        - TTS audio track

        Returns the public URL path, e.g. /api/v1/static/videos/{job_id}.mp4
        """
        os.makedirs(OUTPUT_DIR, exist_ok=True)
        output_path = os.path.join(OUTPUT_DIR, f"{job_id}.mp4")

        # Write audio to a temp WAV file
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as af:
            af.write(audio_bytes)
            audio_path = af.name

        try:
            # Estimate audio duration from WAV bytes
            # MockTTS produces 24kHz 16-bit mono WAV = 48000 bytes/sec
            # Subtract 44-byte WAV header
            data_len = len(audio_bytes) - 44
            duration = max(data_len / 48000.0, 1.0)

            cmd = [
                settings.FFMPEG_PATH,
                "-y",
                "-f", "lavfi",
                "-i", f"color=c={bg_color}:s=1080x1920:r=30:d={duration:.1f}",
                "-i", audio_path,
                "-c:v", "libx264",
                "-preset", "ultrafast",
                "-crf", "28",
                "-pix_fmt", "yuv420p",
                "-c:a", "aac",
                "-b:a", "128k",
                "-shortest",
                output_path,
            ]

            logger.info("[%s] Running FFmpeg compose (ffmpeg=%s, duration=%.1fs)", job_id, settings.FFMPEG_PATH, duration)
            try:
                proc = await asyncio.create_subprocess_exec(
                    *cmd,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                )
                _stdout, stderr = await proc.communicate()

                if proc.returncode != 0:
                    err = stderr.decode("utf-8", errors="replace")[-500:]
                    logger.error("[%s] FFmpeg failed (rc=%d): %s", job_id, proc.returncode, err)
                    raise RuntimeError(f"FFmpeg compose failed (rc={proc.returncode}): {err}")
            except FileNotFoundError as e:
                logger.error("[%s] FFmpeg binary not found: %s", job_id, settings.FFMPEG_PATH)
                raise RuntimeError(f"FFmpeg not found at: {settings.FFMPEG_PATH}") from e

            logger.info("[%s] Video composed → %s (%.1fs)", job_id, output_path, duration)

        finally:
            if os.path.exists(audio_path):
                os.unlink(audio_path)

        return f"/api/v1/static/videos/{job_id}.mp4"
