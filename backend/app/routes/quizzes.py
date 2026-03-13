from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session

from ..question_bank import generate_questions
from ..dependencies import get_session
from ..models import ContentItem, Learner, QuizAttempt
from ..schemas import QuizAttemptCreate, QuizQuestion, QuizResponse, SessionResponse
from .sessions import finalize_learning_session

router = APIRouter(prefix="/quizzes", tags=["quizzes"])


@router.get("", response_model=QuizResponse)
def generate_quiz(
    topic: str = Query(..., min_length=1, description="Content topic to generate questions for."),
    count: int = Query(10, ge=1, le=10, description="Number of questions to generate."),
    seed: int | None = Query(None, description="Optional seed for reproducible quizzes."),
) -> QuizResponse:
    questions = generate_questions(topic=topic, count=count, seed=seed)
    if not questions:
        raise HTTPException(status_code=400, detail="Unable to generate questions for the given topic.")
    payload = [
        QuizQuestion(prompt=item.prompt, choices=item.choices, correct_index=item.correct_index, hint=item.hint)
        for item in questions
    ]
    return QuizResponse(topic=topic, questions=payload)


@router.post("/attempts", response_model=SessionResponse)
def submit_quiz_attempt(
    payload: QuizAttemptCreate,
    session: Session = Depends(get_session),
) -> SessionResponse:
    if payload.question_count != 10:
        raise HTTPException(status_code=400, detail="Quiz attempts must include exactly 10 questions.")

    learner = session.get(Learner, payload.learner_id)
    if not learner:
        raise HTTPException(status_code=404, detail="Learner not found")

    content_item = session.get(ContentItem, payload.content_id)
    if not content_item:
        raise HTTPException(status_code=404, detail="Content item not found")

    attempt = QuizAttempt(
        learner_id=learner.id,
        content_id=content_item.id,
        topic=content_item.topic,
        question_count=payload.question_count,
        score=payload.score,
        total_time_seconds=payload.total_time_seconds,
        answer_changes=payload.answer_changes,
        hints_used=payload.hints_used,
    )
    session.add(attempt)

    return finalize_learning_session(
        session,
        learner,
        content_item,
        score=payload.score,
        time_spent_seconds=payload.total_time_seconds,
        hints_used=payload.hints_used,
    )
