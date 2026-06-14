"""
Qwen / Tongyi Qianwen LLM provider implementation.
Fallback LLM provider.
"""

from openai import AsyncOpenAI

from app.providers.llm.base import LLMProvider


class QwenProvider(LLMProvider):
    def __init__(
        self,
        api_key: str,
        base_url: str = "https://dashscope.aliyuncs.com/compatible-mode/v1",
        model: str = "qwen-max",
    ):
        self.client = AsyncOpenAI(api_key=api_key, base_url=base_url)
        self.model = model

    async def generate(self, system_prompt: str, user_prompt: str, **kwargs) -> str:
        resp = await self.client.chat.completions.create(
            model=kwargs.get("model", self.model),
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
        )
        return resp.choices[0].message.content or "{}"

    async def get_available_models(self) -> list[str]:
        return ["qwen-max", "qwen-plus", "qwen-turbo"]

    def calculate_cost(self, input_tokens: int, output_tokens: int) -> float:
        # qwen-max 约 ¥0.02/1k 输入, ¥0.06/1k 输出（按官方价校准）
        return round(input_tokens / 1000 * 0.02 + output_tokens / 1000 * 0.06, 4)
