"""Per-key sliding-window rate limiter.

In-process by design: state lives in this process's memory, so it resets on
cold start and is not shared across instances. That is an accepted trade-off
for a single free-tier instance, not a bug; do not "fix" it with Redis.

Memory: a key is only kept while it has timestamps inside the window, and
stale keys are swept at most once per window, so the store is bounded by the
number of distinct keys seen in roughly the last two windows.

Not thread-safe, and that is acceptable: every caller is an `async def` handler
on a single event loop and `allow()` never awaits, so nothing can interleave
with it. Anyone adding a sync (`def`) handler, which FastAPI runs in a thread
pool, must add a lock first.
"""

import time
from collections import deque
from collections.abc import Callable


class RateLimiter:
    def __init__(
        self,
        max_requests: int,
        window_seconds: float,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._max_requests = max_requests
        self._window = window_seconds
        self._clock = clock
        self._hits: dict[str, deque[float]] = {}
        self._last_sweep = clock()

    def allow(self, key: str) -> bool:
        """Record a request for `key` and return True if it is within the limit."""
        now = self._clock()
        cutoff = now - self._window
        if now - self._last_sweep >= self._window:
            self._sweep(cutoff)
            self._last_sweep = now

        hits = self._hits.setdefault(key, deque())
        while hits and hits[0] <= cutoff:
            hits.popleft()
        if len(hits) >= self._max_requests:
            return False
        hits.append(now)
        return True

    def _sweep(self, cutoff: float) -> None:
        """Drop keys whose newest timestamp has left the window."""
        stale = [k for k, h in self._hits.items() if not h or h[-1] <= cutoff]
        for k in stale:
            del self._hits[k]
