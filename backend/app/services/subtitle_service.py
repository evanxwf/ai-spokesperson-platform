"""
Subtitle generation service.
Generates SRT/ASS/VTT subtitles from script text and audio duration.
See TECH_SPEC §5.2 subtitle generation implementation.
"""

from dataclasses import dataclass


@dataclass
class SubtitleEntry:
    index: int
    start_time: float
    end_time: float
    text: str
    is_highlight: bool = False


@dataclass
class SubtitleResult:
    srt_content: str
    ass_content: str
    vtt_content: str
    entries: list[SubtitleEntry]
    duration: float


class SubtitleService:
    async def generate(
        self,
        script_text: str,
        audio_duration: float,
        style: dict | None = None,
    ) -> SubtitleResult:
        raise NotImplementedError

    async def get_subtitle(self, subtitle_id: str) -> SubtitleResult:
        raise NotImplementedError
