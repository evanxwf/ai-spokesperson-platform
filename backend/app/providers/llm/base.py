"""
Abstract base class for LLM providers.
See TECH_SPEC §2.4 ScriptService LLM integration.
"""

from abc import ABC, abstractmethod
from typing import List


class LLMProvider(ABC):
    @abstractmethod
    async def generate(self, system_prompt: str, user_prompt: str, **kwargs) -> str:
        """Generate text completion. Returns JSON string."""
        pass

    @abstractmethod
    async def get_available_models(self) -> List[str]:
        pass

    @abstractmethod
    def calculate_cost(self, input_tokens: int, output_tokens: int) -> float:
        pass
