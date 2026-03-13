from __future__ import annotations

from typing import Iterable

from sqlmodel import delete, select

from app.db import session_scope
from app.models import Learner, LearningSession, QuizAttempt

TARGET_LEARNERS: frozenset[str] = frozenset({"Rahul", "Aisha"})


def _clear_progress(session, learner_ids: Iterable[int]) -> None:
    learner_ids = list(learner_ids)
    if not learner_ids:
        return
    session.exec(delete(LearningSession).where(LearningSession.learner_id.in_(learner_ids)))
    session.exec(delete(QuizAttempt).where(QuizAttempt.learner_id.in_(learner_ids)))


def reset_demo_learners() -> dict[str, int]:
    with session_scope() as session:
        learners = session.exec(select(Learner)).all()
        kept_ids: list[int] = []
        removed = 0

        for learner in learners:
            if learner.name in TARGET_LEARNERS:
                kept_ids.append(learner.id)
            else:
                _clear_progress(session, [learner.id])
                session.delete(learner)
                removed += 1

        _clear_progress(session, kept_ids)

        refreshed = 0
        for learner_id in kept_ids:
            learner = session.get(Learner, learner_id)
            if learner is None:
                continue
            learner.last_cluster = None
            learner.last_accuracy = None
            learner.last_avg_time = None
            learner.last_hint_rate = None
            session.add(learner)
            refreshed += 1

        return {"removed": removed, "reset": refreshed}


if __name__ == "__main__":
    result = reset_demo_learners()
    print(
        "Removed {removed} learners and reset progress for {reset}.".format(**result)
    )
