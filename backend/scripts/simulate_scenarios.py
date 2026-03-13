from __future__ import annotations

from typing import Any, Dict

from fastapi.testclient import TestClient

from app.main import app
from app.seed import seed_static_data


def _pretty(title: str, payload: Dict[str, Any]) -> None:
    border = "=" * len(title)
    print(f"\n{title}\n{border}")
    for key, value in payload.items():
        print(f"{key}: {value}")


def run_struggling_scenario(client: TestClient) -> None:
    print("Simulating struggling learner (Rahul)...")
    learner_resp = client.post(
        "/learners",
        json={"name": "Rahul", "grade_level": "Grade 9"},
    )
    learner_resp.raise_for_status()
    learner_id = learner_resp.json()["learner"]["id"]

    content_list = client.get("/content").json()
    target_content = next(
        (item for item in content_list if item["difficulty"] == "medium"),
        content_list[0],
    )

    session_payload = {
        "learner_id": learner_id,
        "content_id": target_content["id"],
        "score": 0.25,
        "time_spent_seconds": 600,
        "hints_used": 4,
    }
    session_resp = client.post("/sessions", json=session_payload)
    session_resp.raise_for_status()
    result = session_resp.json()

    _pretty(
        "Rahul Outcome",
        {
            "Cluster": result["profile"]["cluster"],
            "Narrative": result["profile"]["narrative"],
            "Next Content": result["content"]["title"],
            "Next Difficulty": result["content"]["difficulty"],
            "Rationale": result["rationale"],
            "Top Recommendation": result["recommendations"][0]["title"]
            if result.get("recommendations")
            else "(none)",
        },
    )


def run_advanced_scenario(client: TestClient) -> None:
    print("Simulating advanced learner (Aisha)...")
    learner_resp = client.post(
        "/learners",
        json={"name": "Aisha", "grade_level": "Grade 10"},
    )
    learner_resp.raise_for_status()
    learner_id = learner_resp.json()["learner"]["id"]

    content_list = client.get("/content").json()
    target_content = next(
        (item for item in content_list if item["difficulty"] == "medium"),
        content_list[0],
    )

    session_payload = {
        "learner_id": learner_id,
        "content_id": target_content["id"],
        "score": 0.98,
        "time_spent_seconds": 180,
        "hints_used": 0,
    }
    session_resp = client.post("/sessions", json=session_payload)
    session_resp.raise_for_status()
    result = session_resp.json()

    _pretty(
        "Aisha Outcome",
        {
            "Cluster": result["profile"]["cluster"],
            "Narrative": result["profile"]["narrative"],
            "Next Content": result["content"]["title"],
            "Next Difficulty": result["content"]["difficulty"],
            "Rationale": result["rationale"],
            "Top Recommendation": result["recommendations"][0]["title"]
            if result.get("recommendations")
            else "(none)",
        },
    )


def main() -> None:
    seed_static_data()
    with TestClient(app) as client:
        run_struggling_scenario(client)
        run_advanced_scenario(client)


if __name__ == "__main__":
    main()
