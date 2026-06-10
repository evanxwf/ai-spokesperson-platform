"""
Circuit breaker pattern for external API calls.
See TECH_SPEC §9.2 ProviderCircuitBreakers.
"""

import time
import logging
from functools import wraps
from typing import Callable, Type

logger = logging.getLogger(__name__)


class CircuitBreakerOpenError(Exception):
    """Raised when a call is rejected because the circuit is open."""
    pass


class CircuitBreaker:
    """
    Simple circuit breaker implementation.
    Opens after `failure_threshold` consecutive failures,
    then waits `recovery_timeout` seconds before attempting recovery.
    """

    def __init__(
        self,
        name: str,
        failure_threshold: int = 5,
        recovery_timeout: float = 60.0,
        expected_exceptions: tuple[Type[Exception], ...] = (Exception,),
    ):
        self.name = name
        self.failure_threshold = failure_threshold
        self.recovery_timeout = recovery_timeout
        self.expected_exceptions = expected_exceptions

        self._failure_count: int = 0
        self._last_failure_time: float = 0.0
        self._state: str = "CLOSED"  # CLOSED / OPEN / HALF_OPEN

    @property
    def is_open(self) -> bool:
        if self._state == "CLOSED":
            return False
        if self._state == "OPEN":
            if time.time() - self._last_failure_time >= self.recovery_timeout:
                self._state = "HALF_OPEN"
                logger.info(f"Circuit {self.name} transitioned to HALF_OPEN")
                return False
            return True
        # HALF_OPEN: allow one request through
        return False

    def success(self) -> None:
        self._failure_count = 0
        self._state = "CLOSED"

    def failure(self) -> None:
        self._failure_count += 1
        self._last_failure_time = time.time()
        if self._failure_count >= self.failure_threshold:
            self._state = "OPEN"
            logger.warning(f"Circuit {self.name} OPEN (failures: {self._failure_count})")


def circuit(
    failure_threshold: int = 5,
    recovery_timeout: float = 60.0,
    expected_exceptions: tuple[Type[Exception], ...] = (Exception,),
):
    """Decorator to wrap an async function with a circuit breaker."""
    breaker = CircuitBreaker(
        name="",
        failure_threshold=failure_threshold,
        recovery_timeout=recovery_timeout,
        expected_exceptions=expected_exceptions,
    )

    def decorator(func: Callable):
        breaker.name = func.__name__

        @wraps(func)
        async def wrapper(*args, **kwargs):
            if breaker.is_open:
                raise CircuitBreakerOpenError(f"Circuit {breaker.name} is OPEN")
            try:
                result = await func(*args, **kwargs)
                breaker.success()
                return result
            except expected_exceptions as e:
                breaker.failure()
                raise e
        return wrapper
    return decorator
