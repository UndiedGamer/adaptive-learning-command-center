from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import selectinload
from sqlmodel import Session, select

from ..dependencies import get_session
from ..models import ContentItem, Learner, LearningSession, ResourceItem
from ..personalization import profile_from_history, select_content
from ..schemas import (
    ContentOut,
    LearnerCreate,
    LearnerResponse,
    LearnerSummary,
    RecommendationResponse,
)
from ..state import get_engine

router = APIRouter(prefix="/learners", tags=["learners"])


@router.get("", response_model=list[LearnerSummary])
def list_learners(session: Session = Depends(get_session)) -> list[LearnerSummary]:
    learners = session.exec(select(Learner).order_by(Learner.created_at)).all()
    return [
        LearnerSummary(
            id=learner.id,
            name=learner.name,
            grade_level=learner.grade_level,
            created_at=learner.created_at,
            last_cluster=learner.last_cluster,
            last_accuracy=learner.last_accuracy,
            last_avg_time=learner.last_avg_time,
            last_hint_rate=learner.last_hint_rate,
        )
        for learner in learners
    ]


@router.post("", response_model=LearnerResponse)
def create_or_get_learner(
    payload: LearnerCreate,
    session: Session = Depends(get_session),
) -> LearnerResponse:
    learner = session.exec(select(Learner).where(Learner.name == payload.name)).first()
    if not learner:
        learner = Learner(name=payload.name, grade_level=payload.grade_level)
        session.add(learner)
        session.commit()
        session.refresh(learner)

    learner = session.get(Learner, learner.id)
    if not learner:
        raise HTTPException(status_code=404, detail="Learner not found after creation")

    sessions = session.exec(
        select(LearningSession)
        .where(LearningSession.learner_id == learner.id)
        .options(selectinload(LearningSession.content))
        .order_by(LearningSession.completed_at)
    ).all()
    resources = session.exec(select(ResourceItem)).all()

    engine = get_engine()
    profile = profile_from_history(engine, learner, sessions, resources)

    learner.last_cluster = profile.cluster
    learner.last_accuracy = profile.accuracy
    learner.last_avg_time = profile.avg_time_seconds
    learner.last_hint_rate = profile.hint_rate
    session.add(learner)
    session.commit()

    return LearnerResponse(
        learner=LearnerSummary(
            id=learner.id,
            name=learner.name,
            grade_level=learner.grade_level,
            created_at=learner.created_at,
        ),
        profile=profile,
    )


@router.get("/{learner_id}/profile", response_model=LearnerResponse)
def get_profile(
    learner_id: int,
    session: Session = Depends(get_session),
) -> LearnerResponse:
    learner = session.get(Learner, learner_id)
    if not learner:
        raise HTTPException(status_code=404, detail="Learner not found")

    sessions = session.exec(
        select(LearningSession)
        .where(LearningSession.learner_id == learner.id)
        .options(selectinload(LearningSession.content))
        .order_by(LearningSession.completed_at)
    ).all()
    resources = session.exec(select(ResourceItem)).all()

    engine = get_engine()
    profile = profile_from_history(engine, learner, sessions, resources)

    return LearnerResponse(
        learner=LearnerSummary(
            id=learner.id,
            name=learner.name,
            grade_level=learner.grade_level,
            created_at=learner.created_at,
        ),
        profile=profile,
    )


@router.get("/{learner_id}/next-content", response_model=ContentOut)
def next_content(
    learner_id: int,
    session: Session = Depends(get_session),
) -> ContentOut:
    learner = session.get(Learner, learner_id)
    if not learner:
        raise HTTPException(status_code=404, detail="Learner not found")

    sessions = session.exec(
        select(LearningSession)
        .where(LearningSession.learner_id == learner.id)
        .options(selectinload(LearningSession.content))
        .order_by(LearningSession.completed_at)
    ).all()
    resources = session.exec(select(ResourceItem)).all()
    content_catalog = session.exec(select(ContentItem)).all()

    engine = get_engine()
    profile = profile_from_history(engine, learner, sessions, resources)
    next_item, rationale = select_content(engine, profile, content_catalog, sessions)

    return ContentOut(
        id=next_item.id,
        topic=next_item.topic,
        title=next_item.title,
        summary=next_item.summary,
        difficulty=next_item.difficulty,
        modality=next_item.modality,
        estimated_duration=next_item.estimated_duration,
        rationale=rationale,
    )


@router.get("/{learner_id}/recommendations", response_model=RecommendationResponse)
def learner_recommendations(
    learner_id: int,
    session: Session = Depends(get_session),
) -> RecommendationResponse:
    learner = session.get(Learner, learner_id)
    if not learner:
        raise HTTPException(status_code=404, detail="Learner not found")

    sessions = session.exec(
        select(LearningSession)
        .where(LearningSession.learner_id == learner.id)
        .options(selectinload(LearningSession.content))
        .order_by(LearningSession.completed_at)
    ).all()
    resources = session.exec(select(ResourceItem)).all()

    engine = get_engine()
    profile = profile_from_history(engine, learner, sessions, resources)

    return RecommendationResponse(
        learner_id=learner.id,
        resources=profile.recommendations,
    )
