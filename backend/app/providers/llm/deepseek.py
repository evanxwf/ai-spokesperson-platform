"""
DeepSeek LLM provider implementation.
DeepSeek API is OpenAI-compatible — uses AsyncOpenAI client.
"""

from openai import AsyncOpenAI

from app.providers.llm.base import LLMProvider


class DeepSeekProvider(LLMProvider):
    def __init__(
        self,
        api_key: str,
        base_url: str = "https://api.deepseek.com/v1",
        model: str = "deepseek-chat",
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
            response_format=kwargs.get("response_format", {"type": "json_object"}),
        )
        return resp.choices[0].message.content or "{}"

    async def get_available_models(self) -> list[str]:
        return ["deepseek-chat", "deepseek-reasoner"]

    def calculate_cost(self, input_tokens: int, output_tokens: int) -> float:
        # deepseek-chat: $0.27/1M input, $1.10/1M output ≈ ¥0.002/1k + ¥0.008/1k
        return round(input_tokens / 1000 * 0.002 + output_tokens / 1000 * 0.008, 4)
