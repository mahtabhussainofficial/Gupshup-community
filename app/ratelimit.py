"""A small in-memory guard against password guessing.

Failed logins are counted per (client IP, username-or-email identifier) in a sliding
window. This is deliberately simple: no Redis, no extra service to run for a
500-member community. State is per process, so if you later run several workers or
replicas each one keeps its own count. That is fine for slowing down a script; it is
not a distributed quota.
"""
from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock


class FailureLimiter:
    def __init__(self, limit: int = 8, window_seconds: int = 15 * 60) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self._failures: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def blocked(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            failures = self._failures.get(key)
            if not failures:
                return False
            cutoff = now - self.window_seconds
            while failures and failures[0] <= cutoff:
                failures.popleft()
            if not failures:
                self._failures.pop(key, None)
                return False
            return len(failures) >= self.limit

    def record_failure(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            failures = self._failures.setdefault(key, deque())
            cutoff = now - self.window_seconds
            while failures and failures[0] <= cutoff:
                failures.popleft()
            failures.append(now)

    def clear(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)

    def clear_all(self) -> None:
        with self._lock:
            self._failures.clear()


login_failures = FailureLimiter()
