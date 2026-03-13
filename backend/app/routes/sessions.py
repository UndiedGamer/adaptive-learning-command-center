from __future__ import annotations

from typing import Optional, cast

from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import selectinload
from sqlmodel import Session, asc, desc, select

from ..dependencies import get_session
from ..models import ContentItem, Learner, LearningSession, ResourceItem
from ..personalization import profile_from_history, select_content
from ..realtime import broadcast_event
from ..schemas import ContentOut, SessionCreate, SessionResponse, SessionSummary
from ..state import get_engine

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.get("", response_model=list[SessionSummary])
def list_sessions(
    learner_id: Optional[int] = None,
    limit: int = 20,
    session: Session = Depends(get_session),
) -> list[SessionSummary]:
    limit = max(1, min(limit, 100))
    query = (
        select(LearningSession)
        .options(selectinload(LearningSession.learner), selectinload(LearningSession.content))
        .order_by(desc(LearningSession.completed_at))
    )
    if learner_id is not None:
        query = query.where(LearningSession.learner_id == learner_id)

    results = session.exec(query.limit(limit)).all()
    return [
        SessionSummary(
            id=cast(int, item.id),
            learner_id=cast(int, item.learner_id),
            learner_name=item.learner.name if item.learner else "Unknown",
            content_id=cast(int, item.content_id),
            content_title=item.content.title if item.content else "Unknown",
            content_topic=item.content.topic if item.content else "",
            score=item.score,
            time_spent_seconds=item.time_spent_seconds,
            hints_used=item.hints_used,
            completed_at=item.completed_at,
            difficulty_presented=item.difficulty_presented,
            modality_presented=item.modality_presented,
        )
        for item in results
    ]


def finalize_learning_session(
    session: Session,
    learner: Learner,
    content_item: ContentItem,
    *,
    score: float,
    time_spent_seconds: int,
    hints_used: int,
) -> SessionResponse:
    if learner.id is None or content_item.id is None:
        raise RuntimeError("Learner or content not persisted")

    learner_id = cast(int, learner.id)
    content_id = cast(int, content_item.id)

    new_session = LearningSession(
        learner_id=learner_id,
        content_id=content_id,
        score=score,
        time_spent_seconds=time_spent_seconds,
        hints_used=hints_used,
        difficulty_presented=content_item.difficulty,
        modality_presented=content_item.modality,
    )

    session.add(new_session)
    session.flush()

    sessions = session.exec(
        select(LearningSession)
        .where(LearningSession.learner_id == learner_id)
        .options(selectinload(LearningSession.content))
        .order_by(asc(LearningSession.completed_at))
    ).all()
    resources = session.exec(select(ResourceItem)).all()
    content_catalog = session.exec(select(ContentItem)).all()

    engine = get_engine()
    profile = profile_from_history(engine, learner, sessions, resources)
    next_item, rationale = select_content(engine, profile, content_catalog, sessions)
    feedback = engine.generate_feedback(profile, last_session=new_session)

    learner.last_cluster = profile.cluster
    learner.last_accuracy = profile.accuracy
    learner.last_avg_time = profile.avg_time_seconds
    learner.last_hint_rate = profile.hint_rate
    session.add(learner)
    session.commit()

    session.refresh(learner)
    session.refresh(new_session)

    return SessionResponse(
        content=ContentOut(
            id=cast(int, next_item.id),
            topic=next_item.topic,
            title=next_item.title,
            summary=next_item.summary,
            difficulty=next_item.difficulty,
            modality=next_item.modality,
            estimated_duration=next_item.estimated_duration,
            rationale=rationale,
        ),
        feedback=feedback,
        profile=profile,
    )


@router.post("", response_model=SessionResponse)
def record_session(
    payload: SessionCreate,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
) -> SessionResponse:
    learner = session.get(Learner, payload.learner_id)
    if not learner:
        raise HTTPException(status_code=404, detail="Learner not found")

    content_item = session.get(ContentItem, payload.content_id)
    if not content_item:
        raise HTTPException(status_code=404, detail="Content item not found")

    response = finalize_learning_session(
        session,
        learner,
        content_item,
        score=payload.score,
        time_spent_seconds=payload.time_spent_seconds,
        hints_used=payload.hints_used,
    )

    assert learner.id is not None and content_item.id is not None
    event_payload = {
        "type": "session_saved",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "learnerId": cast(int, learner.id),
        "contentId": cast(int, content_item.id),
        "score": payload.score,
        "timeSpentSeconds": payload.time_spent_seconds,
        "hintsUsed": payload.hints_used,
        "profile": response.profile.dict(),
    }

    background_tasks.add_task(broadcast_event, event_payload)

    return response
