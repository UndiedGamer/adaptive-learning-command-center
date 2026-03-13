from __future__ import annotations

from typing import Optional

from .personalization import AdaptiveEngine

_engine: Optional[AdaptiveEngine] = None


def get_engine() -> AdaptiveEngine:
    global _engine
    if _engine is None:
        _engine = AdaptiveEngine()
    return _engine


def set_engine(engine: Optional[AdaptiveEngine]) -> None:
    global _engine
    _engine = engine
