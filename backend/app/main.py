from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import init_db
from .routes import content, learners, realtime, sessions, quizzes
from .seed import seed_static_data
from .state import set_engine
from .personalization import AdaptiveEngine
from .datasets import seed_external_dataset

settings = get_settings()

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    seed_static_data()
    seed_external_dataset()
    set_engine(AdaptiveEngine(seed=settings.clustering_seed))


@app.get("/health")
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(learners.router)
app.include_router(content.router)
app.include_router(sessions.router)
app.include_router(quizzes.router)
app.include_router(realtime.router)
