"""
DashScope ASR provider using paraformer-v2 (async transcription task).
file_url must be a publicly accessible URL (e.g. MinIO public URL).
"""

import asyncio
from http import HTTPStatus

import httpx
from dashscope.audio.asr import Transcription

from app.providers.asr.base import ASRProvider, Transcript


class DashScopeASRProvider(ASRProvider):
    """paraformer-v2 录音文件识别（异步任务）。file_url 须可公网访问（MinIO 公开 URL）。"""

    def __init__(self, api_key: str, model: str = "paraformer-v2"):
        self.api_key = api_key
        self.model = model

    async def transcribe(self, file_url: str, language_hints: list[str] | None = None) -> Transcript:
        language_hints = language_hints or ["zh", "en"]

        def _submit_and_wait():
            task = Transcription.async_call(
                model=self.model,
                file_urls=[file_url],
                language_hints=language_hints,
                api_key=self.api_key,
            )
            return Transcription.wait(task=task.output.task_id, api_key=self.api_key)

        resp = await asyncio.to_thread(_submit_and_wait)
        if resp.status_code != HTTPStatus.OK:
            raise RuntimeError(f"ASR 失败: {resp.status_code} {getattr(resp, 'message', '')}")

        results = resp.output.get("results", [])
        if not results or results[0].get("subtask_status") != "SUCCEEDED":
            raise RuntimeError("ASR 未返回有效结果")

        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.get(results[0]["transcription_url"])
            r.raise_for_status()
            data = r.json()

        text_parts, segments = [], []
        for tr in data.get("transcripts", []):
            text_parts.append(tr.get("text", ""))
            for s in tr.get("sentences", []):
                segments.append({
                    "begin_ms": s.get("begin_time", 0),
                    "end_ms": s.get("end_time", 0),
                    "text": s.get("text", ""),
                })

        return Transcript(text="".join(text_parts), segments=segments)
