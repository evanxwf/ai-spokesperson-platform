"""
DeepSeek LLM provider implementation.
See TECH_SPEC §2.4 implementation using DeepSeek-V3.
"""

from app.providers.llm.base import LLMProvider


class DeepSeekProvider(LLMProvider):
    def __init__(self, api_key: str, base_url: str = "https://api.deepseek.com/v1"):
        self.api_key = api_key
        self.base_url = base_url

    async def generate(self, system_prompt: str, user_prompt: str, **kwargs) -> str:
        raise NotImplementedError

    async def get_available_models(self) -> list[str]:
        raise NotImplementedError

    def calculate_cost(self, input_tokens: int, output_tokens: int) -> float:
        raise NotImplementedError
