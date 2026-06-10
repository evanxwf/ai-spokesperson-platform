"""
Script generation service.
Orchestrates LLM calls via providers, manages caching, and validates output.
See TECH_SPEC §2.4 implementation.
"""

from app.models.script import ScriptGenerateRequest, ScriptGenerateResponse


class ScriptService:
    async def generate(self, request: ScriptGenerateRequest) -> ScriptGenerateResponse:
        raise NotImplementedError

    async def get_script(self, script_id: str) -> ScriptGenerateResponse:
        raise NotImplementedError

    async def get_history(self, user_id: str, page: int = 1, limit: int = 20) -> list[ScriptGenerateResponse]:
        raise NotImplementedError

    async def favorite(self, script_id: str) -> None:
        raise NotImplementedError

    async def delete(self, script_id: str) -> None:
        raise NotImplementedError

    async def get_templates(self, category: str | None = None) -> list[dict]:
        raise NotImplementedError
