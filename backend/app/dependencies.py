from functools import lru_cache
from typing import Generator

from fastapi import Depends
from sqlmodel import Session

from .config import Settings, get_settings
from .db import engine


def get_session() -> Generator[Session, None, None]:
    session = Session(engine)
    try:
        yield session
    finally:
        session.close()


@lru_cache()
def get_cached_settings() -> Settings:
    return get_settings()
