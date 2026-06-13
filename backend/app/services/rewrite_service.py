"""
Copy rewrite service — reuses LLM provider infrastructure from ScriptService.
"""
import json
import time
from typing import Optional

from app.config import settings
from app.providers.llm.base import LLMProvider


class RewriteService:
    """文案改写服务 — 复用现有 LLM Provider 架构"""

    MODE_PROMPTS = {
        "style_switch": (
            "你是一位短视频文案优化专家。请将以下原始口播文案改写为目标风格的版本。\n\n"
            "【原始文案】\n{source_text}\n\n"
            "【目标风格】{target_style}\n"
            "【要求】\n"
            "1. 保留原始文案的核心信息和卖点\n"
            "2. 套用目标风格的语调、结构和句式\n"
            "3. 语言口语化、接地气，适合口播\n"
            "4. 必须包含 Hook 开头和 CTA 结尾\n"
            "5. 控制 80-200 字，朗读时长 30-60 秒\n"
        ),
        "dedup": (
            "你是一位短视频文案优化专家。请对以下原始文案进行去重改写。\n\n"
            "【原始文案】\n{source_text}\n\n"
            "【要求】\n"
            "1. 保留核心信息和卖点不变\n"
            "2. 换用不同的表达方式、句式和关键词\n"
            "3. 调整叙事顺序，但不改变信息完整性\n"
            "4. 语言口语化、接地气，适合口播\n"
            "5. 控制 80-200 字，朗读时长 30-60 秒\n"
        ),
        "expand": (
            "你是一位短视频文案策划专家。请基于以下原始文案的核心主题自由扩写全新脚本。\n\n"
            "【原始文案（参考）】\n{source_text}\n\n"
            "【要求】\n"
            "1. 提取核心主题和卖点，自由发挥创作\n"
            "2. 可以扩展场景、增加细节、丰富表达\n"
            "3. 语言口语化、接地气，适合口播\n"
            "4. 必须包含 Hook 开头和 CTA 结尾\n"
            "5. 控制 80-200 字，朗读时长 30-60 秒\n"
        ),
        "extract_sell": (
            "你是一位短视频文案策划专家。请先提取原始文案的核心卖点，再生成全新脚本。\n\n"
            "【原始文案】\n{source_text}\n\n"
            "【目标风格】{target_style}\n"
            "【要求】\n"
            "1. 首先提取并列出 3-5 个核心卖点\n"
            "2. 基于卖点，按目标风格创作全新口播脚本\n"
            "3. 语言口语化、接地气，适合口播\n"
            "4. 必须包含 Hook 开头和 CTA 结尾\n"
            "5. 控制 80-200 字，朗读时长 30-60 秒\n"
        ),
    }

    def __init__(self):
        self._provider: Optional[LLMProvider] = None

    def _get_provider(self) -> LLMProvider:
        if self._provider is None:
            if settings.DEEPSEEK_API_KEY and settings.DEEPSEEK_API_KEY != "sk-xxx":
                from app.providers.llm.deepseek import DeepSeekProvider
                self._provider = DeepSeekProvider(
                    api_key=settings.DEEPSEEK_API_KEY,
                    base_url=settings.DEEPSEEK_BASE_URL,
                )
            else:
                from app.providers.llm.mock import MockLLMProvider
                self._provider = MockLLMProvider()
        return self._provider

    @staticmethod
    def _output_format(version_count: int) -> str:
        """生成 JSON 输出格式说明"""
        version_entries = []
        for i in range(version_count):
            label = chr(65 + i)
            version_entries.append(
                f'      {{\n'
                f'        "version": "{label}",\n'
                f'        "title": "标题",\n'
                f'        "hook": "前3秒Hook话术",\n'
                f'        "body": "完整口播正文",\n'
                f'        "cta": "行动号召",\n'
                f'        "duration_estimate": "35秒",\n'
                f'        "word_count": 120,\n'
                f'        "keywords_highlight": ["关键词1", "关键词2"]\n'
                f'      }}'
            )
        scripts_body = ",\n".join(version_entries)
        return (
            f"{{\n"
            f'  "scripts": [\n{scripts_body}\n'
            f'  ],\n'
            f'  "titles": ["标题1", "标题2", "标题3"],\n'
            f'  "cover_text": "封面文案",\n'
            f'  "hashtags": ["#标签1", "#标签2"]\n'
            f"}}"
        )

    async def rewrite(
        self,
        source_text: str,
        mode: str,
        target_style: str | None = None,
        industry: str | None = None,
        version_count: int = 3,
    ) -> dict:
        """执行文案改写"""
        if mode not in self.MODE_PROMPTS:
            raise ValueError(f"不支持的改写模式: {mode}")

        prompt_template = self.MODE_PROMPTS[mode]
        user_prompt = prompt_template.format(
            source_text=source_text,
            target_style=target_style or "",
        )

        system_prompt = (
            "你是一位资深短视频文案策划专家。"
            "输出必须严格遵循 JSON 格式。"
        )
        user_prompt += (
            f"\n\n【输出格式】严格 JSON，包含 {version_count} 个版本：\n"
            + self._output_format(version_count)
        )

        provider = self._get_provider()
        start_time = time.time()
        raw_json = await provider.generate(
            system_prompt,
            user_prompt,
            response_format={"type": "json_object"},
        )
        latency_ms = int((time.time() - start_time) * 1000)

        data = json.loads(raw_json)
        scripts = data.get("scripts", [])
        total_words = sum(s.get("word_count", 0) for s in scripts)
        cost = provider.calculate_cost(
            input_tokens=len(user_prompt) // 2,
            output_tokens=total_words * 2,
        )

        return {
            **data,
            "cost": cost,
            "latency_ms": latency_ms,
        }


rewrite_service = RewriteService()
