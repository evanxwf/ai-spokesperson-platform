"""
Multi-level caching system (L1 memory + L2 Redis).
See TECH_SPEC §10.2 GenerationCache implementation.
"""

from typing import Any, Optional


class LRUCache:
    """Simple LRU in-memory cache (L1)."""

    def __init__(self, maxsize: int = 1000):
        self.maxsize = maxsize
        self._cache: dict[str, Any] = {}

    def get(self, key: str) -> Optional[Any]:
        return self._cache.get(key)

    def set(self, key: str, value: Any) -> None:
        if len(self._cache) >= self.maxsize:
            # Simple eviction: remove first key
            first_key = next(iter(self._cache))
            del self._cache[first_key]
        self._cache[key] = value


class RedisCache:
    """Redis-backed cache (L2)."""

    def __init__(self, redis_url: str, prefix: str = "cache:", ttl: int = 3600):
        self.redis_url = redis_url
        self.prefix = prefix
        self.ttl = ttl

    async def get(self, key: str) -> Optional[Any]:
        raise NotImplementedError

    async def set(self, key: str, value: Any, ttl: Optional[int] = None) -> None:
        raise NotImplementedError

    async def delete(self, key: str) -> None:
        raise NotImplementedError

    async def exists(self, key: str) -> bool:
        raise NotImplementedError


class GenerationCache:
    """Two-level cache for generation results. See TECH_SPEC §10.2."""

    def __init__(self, redis_url: str, prefix: str = "gen:", ttl: int = 86400):
        self.l1 = LRUCache(maxsize=1000)
        self.l2 = RedisCache(redis_url=redis_url, prefix=prefix, ttl=ttl)

    async def get(self, key: str) -> Optional[dict]:
        # L1
        value = self.l1.get(key)
        if value is not None:
            return value
        # L2
        value = await self.l2.get(key)
        if value is not None:
            self.l1.set(key, value)
            return value
        return None

    async def set(self, key: str, value: dict) -> None:
        self.l1.set(key, value)
        await self.l2.set(key, value)
