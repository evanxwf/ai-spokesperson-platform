"""
Video composition service — uses FFmpeg to compose a simple MP4
from TTS audio + text overlay + background colour.
"""

import asyncio
import logging
import os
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
        Compose a 1080×1920 MP4 with:
        - solid-colour background
        - title text (top)
        - body text (lower third)
        - TTS audio track

        Returns the public URL path, e.g. /api/v1/static/videos/{job_id}.mp4
        """
        os.makedirs(OUTPUT_DIR, exist_ok=True)
        output_path = os.path.join(OUTPUT_DIR, f"{job_id}.mp4")

        # Write audio to a temp WAV file (MockTTS already produces WAV)
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as af:
            af.write(audio_bytes)
            audio_path = af.name

        try:
            safe_title = _escape_text(title) if title else "AI 口播视频"
            safe_body = _escape_text(_wrap_text(body))

            title_filter = (
                f"drawtext=text='{safe_title}':"
                f"fontcolor=white:fontsize=56:"
                f"x=(w-text_w)/2:y=120:"
                f"fontfile=/Windows/Fonts/msyh.ttc:"
                f"bordercolor=black@0.4:borderw=3"
            )
            body_filter = (
                f"drawtext=text='{safe_body}':"
                f"fontcolor=white:fontsize=32:"
                f"x=(w-text_w)/2:y=h-th-280:"
                f"fontfile=/Windows/Fonts/msyh.ttc:"
                f"bordercolor=black@0.4:borderw=2:"
                f"line_spacing=12"
            )

            cmd = [
                settings.FFMPEG_PATH,
                "-y",
                "-f", "lavfi",
                "-i", f"color=c={bg_color}:s=1080x1920:r=30:d=10",
                "-f", "lavfi",
                "-i", "anullsrc=r=44100:cl=mono",
                "-i", audio_path,
                "-filter_complex",
                f"[0:v]{title_filter}[v1];[v1]{body_filter}[v2]",
                "-map", "[v2]",
                "-map", "2:a",
                "-c:v", "libx264",
                "-preset", "ultrafast",
                "-crf", "28",
                "-pix_fmt", "yuv420p",
                "-c:a", "aac",
                "-b:a", "128k",
                "-shortest",
                output_path,
            ]

            logger.info("[%s] Running FFmpeg compose", job_id)
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            _stdout, stderr = await proc.communicate()

            if proc.returncode != 0:
                err = stderr.decode("utf-8", errors="replace")[-500:]
                logger.error("[%s] FFmpeg failed: %s", job_id, err)
                raise RuntimeError(f"FFmpeg compose failed: {err}")

            logger.info("[%s] Video composed → %s", job_id, output_path)

        finally:
            if os.path.exists(audio_path):
                os.unlink(audio_path)

        return f"/api/v1/static/videos/{job_id}.mp4"


def _escape_text(text: str) -> str:
    """Escape single quotes and colons for FFmpeg drawtext filter."""
    return text.replace("'", "'\\\\''").replace(":", "\\:")


def _wrap_text(text: str, chars_per_line: int = 16) -> str:
    """Insert newlines to roughly wrap CJK text for FFmpeg drawtext."""
    lines = []
    current = ""
    count = 0
    for ch in text:
        if ch == "\n":
            lines.append(current)
            current = ""
            count = 0
            continue
        current += ch
        count += 1
        if count >= chars_per_line:
            lines.append(current)
            current = ""
            count = 0
    if current:
        lines.append(current)
    return "\\n".join(lines)
