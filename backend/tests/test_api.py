from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlmodel import select

from backend.app.config import get_settings
from backend.app.main import app  # noqa: E402
from backend.app.state import set_engine
from backend.app.db import session_scope
from backend.app.models import QuizAttempt


@pytest.fixture()
def client(tmp_path, monkeypatch) -> Generator[TestClient, None, None]:
    db_path = tmp_path / "test_app.db"
    monkeypatch.setenv("AI_TUTOR_DATABASE_URL", f"sqlite:///{db_path}")
    get_settings.cache_clear()
    set_engine(None)
    if db_path.exists():
        db_path.unlink()
    with TestClient(app) as test_client:
        yield test_client


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_low_performance_triggers_supportive_pathway(client: TestClient) -> None:
    learner_resp = client.post("/learners", json={"name": "Test Learner", "grade_level": "Grade 8"})
    assert learner_resp.status_code == 200
    learner_id = learner_resp.json()["learner"]["id"]

    content_list = client.get("/content").json()
    target_content = next(item for item in content_list if item["difficulty"] == "medium")

    session_resp = client.post(
        "/sessions",
        json={
            "learner_id": learner_id,
            "content_id": target_content["id"],
            "score": 0.25,
            "time_spent_seconds": 180,
            "hints_used": 4,
        },
    )
    assert session_resp.status_code == 200
    payload = session_resp.json()
    assert payload["profile"]["cluster"] == "struggling"
    assert payload["content"]["difficulty"] in {"easy", "medium"}
    assert "reinforce" in payload["feedback"].lower()


def test_high_performance_unlocks_challenge_mode(client: TestClient) -> None:
    learner_resp = client.post("/learners", json={"name": "Advanced Learner", "grade_level": "Grade 10"})
    assert learner_resp.status_code == 200
    learner_id = learner_resp.json()["learner"]["id"]

    content_list = client.get("/content").json()
    medium_item = next(item for item in content_list if item["difficulty"] == "medium")

    session_resp = client.post(
        "/sessions",
        json={
            "learner_id": learner_id,
            "content_id": medium_item["id"],
            "score": 0.95,
            "time_spent_seconds": 40,
            "hints_used": 0,
        },
    )
    assert session_resp.status_code == 200
    payload = session_resp.json()
    assert payload["profile"]["cluster"] == "advanced"
    assert payload["content"]["difficulty"] in {"hard", "challenge"}
    assert "raise the bar" in payload["feedback"].lower()


def test_synthetic_dataset_ingestion(tmp_path, monkeypatch) -> None:
    db_path = tmp_path / "dataset_app.db"
    monkeypatch.setenv("AI_TUTOR_DATABASE_URL", f"sqlite:///{db_path}")
    monkeypatch.setenv("AI_TUTOR_DATASET_TYPE", "synthetic")
    monkeypatch.setenv("AI_TUTOR_DATASET_SAMPLE_LIMIT", "15")
    get_settings.cache_clear()
    set_engine(None)
    if db_path.exists():
        db_path.unlink()

    with TestClient(app) as synthetic_client:
        response = synthetic_client.get("/sessions")

    assert response.status_code == 200
    data = response.json()
    assert data, "Synthetic dataset ingestion should create session history"


def test_generate_fraction_quiz(client: TestClient) -> None:
    response = client.get("/quizzes", params={"topic": "fractions", "count": 3, "seed": 42})
    assert response.status_code == 200
    payload = response.json()
    assert payload["topic"] == "fractions"
    assert len(payload["questions"]) == 3
    question = payload["questions"][0]
    assert "fraction" in question["prompt"].lower()
    assert 0 <= question["correct_index"] < len(question["choices"])

    default_response = client.get("/quizzes", params={"topic": "fractions"})
    assert default_response.status_code == 200
    default_payload = default_response.json()
    assert len(default_payload["questions"]) == 10


def test_submit_quiz_attempt_records_metrics(client: TestClient) -> None:
    learner_resp = client.post("/learners", json={"name": "Quiz Taker", "grade_level": "Grade 9"})
    assert learner_resp.status_code == 200
    learner_id = learner_resp.json()["learner"]["id"]

    content_list = client.get("/content").json()
    quiz_content = next(item for item in content_list if item["modality"] == "quiz")

    attempt_payload = {
        "learner_id": learner_id,
        "content_id": quiz_content["id"],
        "score": 0.7,
        "total_time_seconds": 125,
        "answer_changes": 5,
        "hints_used": 2,
        "question_count": 10,
    }
    attempt_response = client.post("/quizzes/attempts", json=attempt_payload)
    assert attempt_response.status_code == 200
    data = attempt_response.json()
    assert data["profile"]["cluster"] in {"steady", "struggling", "advanced"}

    sessions = client.get("/sessions", params={"learner_id": learner_id}).json()
    assert sessions, "Quiz attempt should record a learning session"
    latest_session = sessions[0]
    assert latest_session["time_spent_seconds"] == attempt_payload["total_time_seconds"]
    assert latest_session["hints_used"] == attempt_payload["hints_used"]

    with session_scope() as scoped_session:
        attempts = scoped_session.exec(select(QuizAttempt).where(QuizAttempt.learner_id == learner_id)).all()
        assert attempts, "Quiz attempt row should be stored"
        stored_attempt = attempts[-1]
        assert stored_attempt.answer_changes == attempt_payload["answer_changes"]
        assert stored_attempt.total_time_seconds == attempt_payload["total_time_seconds"]
        assert stored_attempt.question_count == 10
