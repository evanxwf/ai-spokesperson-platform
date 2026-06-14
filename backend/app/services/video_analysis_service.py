"""
VideoAnalysisService — 基于视频的 AI 文案解析核心编排服务。

六步流程：护栏 → ASR 转写 → 抽帧 → 视觉理解 → 融合 → 返回结构化结果。
所有 provider 均支持依赖注入，便于测试使用 mock。
"""

import json
import logging

from app.config import settings
from app.providers.asr import get_asr_provider
from app.providers.vision import get_vision_provider
from app.providers.llm.qwen import QwenProvider

logger = logging.getLogger("ai-spokesperson")

FUSION_SYSTEM = (
    "你是短视频文案分析专家。根据视频口播逐字稿和画面要点，"
    "输出 JSON：{title, hook, body, cta, selling_points:[], visual_points:[]}。"
    "hook 是开头钩子，body 是正文，cta 是行动号召，selling_points 是卖点列表，"
    "visual_points 是画面表现要点。只输出 JSON。"
)


class _MockFusionProvider:
    """无 DASHSCOPE key 时的占位融合：返回合法的视频分析结构化文案。"""

    async def generate(self, system_prompt: str, user_prompt: str, **kwargs) -> str:
        return json.dumps({
            "title": "（mock）爆款短视频文案",
            "hook": "家人们，这个真的绝了！",
            "body": "口播正文示例：产品卖点逐条展开……",
            "cta": "点击下方立即下单",
            "selling_points": ["限时立减", "买一送一"],
            "visual_points": ["产品特写", "字幕强调优惠"],
        }, ensure_ascii=False)

    def calculate_cost(self, input_tokens: int, output_tokens: int) -> float:
        return 0.0


class VideoAnalysisService:
    def __init__(self, asr=None, vision=None, fusion=None, frame_extractor=None):
        self.asr = asr or get_asr_provider()
        self.vision = vision or get_vision_provider()
        self.fusion = fusion or self._default_fusion()
        self._frame_extractor = frame_extractor  # async (video_url, max_frames) -> list[url]

    def _default_fusion(self):
        if settings.QWEN_API_KEY and settings.QWEN_API_KEY not in ("", "sk-xxx"):
            return QwenProvider(
                api_key=settings.QWEN_API_KEY,
                base_url=settings.QWEN_BASE_URL,
                model=settings.FUSION_MODEL,
            )
        return _MockFusionProvider()

    async def analyze(
        self, video_id: str, video_url: str, duration: int, user_id: str
    ) -> dict:
        # 0. 护栏：视频超过 5 分钟拒绝
        if duration and duration > settings.VIDEO_ANALYSIS_MAX_DURATION_S:
            return {
                "status": "failed",
                "error_message": "视频超过5分钟，暂不支持解析",
            }

        try:
            # 1. 口播转写
            transcript = await self.asr.transcribe(video_url)

            # 2. 抽帧（注入式；真实实现在 runner 任务，默认无抽帧）
            frame_urls = (
                await self._frame_extractor(video_url, settings.VIDEO_ANALYSIS_MAX_FRAMES)
                if self._frame_extractor
                else []
            )

            # 3. 画面理解
            visual_desc = (
                await self.vision.analyze_frames(
                    frame_urls,
                    "逐帧描述画面卖点、字幕、产品，归纳整体画面表现。",
                )
                if frame_urls
                else ""
            )

            # 4. 融合：ASR + 视觉 → 结构化文案 JSON
            user_prompt = (
                f"口播逐字稿：\n{transcript.text}\n\n画面要点：\n{visual_desc}"
            )
            raw = await self.fusion.generate(FUSION_SYSTEM, user_prompt)
            parsed = json.loads(raw)
            cost = self.fusion.calculate_cost(len(user_prompt) // 2, len(raw) // 2)

            return {
                "status": "completed",
                "transcript": {
                    "text": transcript.text,
                    "segments": transcript.segments,
                },
                "visual_summary": {
                    "frames": [{"url": u} for u in frame_urls],
                    "summary": visual_desc,
                },
                "parsed_script": parsed,
                "cost": cost,
            }

        except Exception as e:
            logger.exception("视频解析失败 video_id=%s", video_id)
            return {
                "status": "failed",
                "error_message": str(e)[:500],
            }
