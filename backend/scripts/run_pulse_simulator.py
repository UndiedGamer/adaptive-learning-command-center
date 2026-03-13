from __future__ import annotations

import argparse
import itertools
import random
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, List, Sequence

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
from sqlmodel import delete, select  # noqa: E402

from app.db import session_scope  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Learner, LearningSession  # noqa: E402
from app.seed import seed_static_data  # noqa: E402


@dataclass(frozen=True)
class LearnerPersona:
    """Represents a synthetic learner that the simulator can drive."""

    name: str
    grade_level: str
    focus_topics: tuple[str, ...]
    base_accuracy: float
    volatility: float
    base_hints: float
    base_time: int
    time_stddev: int
    hint_stddev: float = 1.0
    min_time: int = 150

    def applies_to(self, topics: Iterable[str]) -> bool:
        return any(topic in self.focus_topics for topic in topics)

    def sample_score(self, rng: random.Random, shift: float = 0.0) -> float:
        value = rng.normalvariate(self.base_accuracy + shift, self.volatility)
        return max(0.05, min(0.99, value))


@dataclass(frozen=True)
class SimulationEvent:
    """Describes a short-lived cohort trend the dashboard should pick up."""

    label: str
    description: str
    topics: tuple[str, ...]
    accuracy_shift: float
    hint_shift: float
    time_multiplier: float
    iterations: int


PERSONAS: tuple[LearnerPersona, ...] = (
    LearnerPersona(
        name="Rahul",
        grade_level="Grade 9",
        focus_topics=("fractions",),
        base_accuracy=0.52,
        volatility=0.08,
        base_hints=2.8,
        base_time=420,
        time_stddev=80,
        hint_stddev=1.0,
    ),
    LearnerPersona(
        name="Aisha",
        grade_level="Grade 10",
        focus_topics=("climate-change",),
        base_accuracy=0.82,
        volatility=0.06,
        base_hints=0.05,
        base_time=85,
        time_stddev=20,
        hint_stddev=0.1,
        min_time=40,
    ),
    LearnerPersona(
        name="Maya",
        grade_level="Grade 9",
        focus_topics=("fractions", "climate-change"),
        base_accuracy=0.68,
        volatility=0.07,
        base_hints=1.4,
        base_time=300,
        time_stddev=70,
        hint_stddev=1.0,
    ),
    LearnerPersona(
        name="Diego",
        grade_level="Grade 10",
        focus_topics=("climate-change",),
        base_accuracy=0.74,
        volatility=0.09,
        base_hints=1.1,
        base_time=200,
        time_stddev=55,
        hint_stddev=1.0,
    ),
    LearnerPersona(
        name="Linh",
        grade_level="Grade 9",
        focus_topics=("fractions",),
        base_accuracy=0.61,
        volatility=0.1,
        base_hints=2.0,
        base_time=360,
        time_stddev=85,
        hint_stddev=1.0,
    ),
    LearnerPersona(
        name="Noah",
        grade_level="Grade 9",
        focus_topics=("fractions",),
        base_accuracy=0.57,
        volatility=0.09,
        base_hints=2.2,
        base_time=380,
        time_stddev=90,
        hint_stddev=1.0,
    ),
    LearnerPersona(
        name="Ava",
        grade_level="Grade 10",
        focus_topics=("climate-change",),
        base_accuracy=0.76,
        volatility=0.07,
        base_hints=1.0,
        base_time=140,
        time_stddev=40,
        hint_stddev=0.6,
        min_time=55,
    ),
    LearnerPersona(
        name="Arjun",
        grade_level="Grade 10",
        focus_topics=("climate-change",),
        base_accuracy=0.9,
        volatility=0.02,
        base_hints=0.02,
        base_time=42,
        time_stddev=5,
        hint_stddev=0.05,
        min_time=28,
    ),
    LearnerPersona(
        name="Sofia",
        grade_level="Grade 11",
        focus_topics=("climate-change", "fractions"),
        base_accuracy=0.94,
        volatility=0.015,
        base_hints=0.01,
        base_time=36,
        time_stddev=4,
        hint_stddev=0.04,
        min_time=24,
    ),
)


EVENT_SEQUENCE: tuple[SimulationEvent, ...] = (
    SimulationEvent(
        label="advanced_extension_sprint",
        description=(
            "Extension labs unlocked for high flyers; expect near-perfect accuracy, minimal hints, and faster times."
        ),
        topics=("climate-change", "fractions"),
        accuracy_shift=0.2,
        hint_shift=-1.5,
        time_multiplier=0.55,
        iterations=6,
    ),
    SimulationEvent(
        label="fractions_struggle_wave",
        description="Concept check on equivalent fractions triggered a spike in struggles and hint usage.",
        topics=("fractions",),
        accuracy_shift=-0.18,
        hint_shift=2.5,
        time_multiplier=1.35,
        iterations=8,
    ),
    SimulationEvent(
        label="climate_rebound",
        description="Small-group coaching helped climate-change mastery rebound with lower hint reliance.",
        topics=("climate-change",),
        accuracy_shift=0.12,
        hint_shift=-0.8,
        time_multiplier=0.8,
        iterations=6,
    ),
    SimulationEvent(
        label="mixed_rotation",
        description="Rotating practice set keeps the cohort steady across both strands.",
        topics=("fractions", "climate-change"),
        accuracy_shift=0.02,
        hint_shift=0.0,
        time_multiplier=1.0,
        iterations=5,
    ),
)


def build_content_index(content_items: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
    index: Dict[str, List[Dict[str, Any]]] = {}
    for item in content_items:
        topic = str(item["topic"])
        index.setdefault(topic, []).append(item)
    return index


def purge_simulation_state(personas: Sequence[LearnerPersona]) -> None:
    persona_names = {persona.name for persona in personas}
    with session_scope() as session:
        session.exec(delete(LearningSession))  # type: ignore[arg-type]
        # Remove any previously seeded synthetic cohort learners.
        session.exec(delete(Learner).where(Learner.name.like("synthetic-cs-sim-%")))  # type: ignore[arg-type]
        learners = session.exec(select(Learner)).all()
        for learner in learners:
            if learner.name not in persona_names:
                continue
            learner.last_cluster = None
            learner.last_accuracy = None
            learner.last_avg_time = None
            learner.last_hint_rate = None
            session.add(learner)


def ensure_cohort(client: TestClient, personas: Sequence[LearnerPersona]) -> Dict[str, int]:
    existing = {item["name"]: item["id"] for item in client.get("/learners").json()}
    mapping: Dict[str, int] = {}
    for persona in personas:
        learner_id = existing.get(persona.name)
        if learner_id is None:
            response = client.post(
                "/learners",
                json={"name": persona.name, "grade_level": persona.grade_level},
            )
            response.raise_for_status()
            learner_id = response.json()["learner"]["id"]
        mapping[persona.name] = learner_id
    return mapping


def clamp(value: float, lower: float, upper: float) -> float:
    return max(lower, min(upper, value))


def pick_content(
    persona: LearnerPersona,
    content_index: Dict[str, List[Dict[str, Any]]],
    rng: random.Random,
    active_event: SimulationEvent | None,
) -> Dict[str, Any]:
    candidate_topics: List[str] = list(persona.focus_topics)
    if active_event and persona.applies_to(active_event.topics):
        candidate_topics = [topic for topic in active_event.topics if topic in content_index] or candidate_topics

    for topic in candidate_topics:
        options = content_index.get(topic)
        if options:
            return rng.choice(options)

    # Fallback to any available item if personas are ahead of content seeding.
    return rng.choice(next(iter(content_index.values())))


def render_session(
    client: TestClient,
    persona: LearnerPersona,
    learner_id: int,
    content_item: Dict[str, Any],
    active_event: SimulationEvent | None,
    rng: random.Random,
) -> None:
    event_applies = active_event is not None and persona.applies_to(active_event.topics)
    score_shift = 0.0
    hint_shift = 0.0
    time_multiplier = 1.0
    if active_event and event_applies:
        score_shift = active_event.accuracy_shift
        hint_shift = active_event.hint_shift
        time_multiplier = active_event.time_multiplier

    score = round(persona.sample_score(rng, score_shift), 2)
    hints = max(0, int(round(rng.normalvariate(persona.base_hints + hint_shift, persona.hint_stddev))))
    time_spent = clamp(
        rng.normalvariate(persona.base_time * time_multiplier, persona.time_stddev),
        persona.min_time,
        900,
    )

    content_id_raw = content_item.get("id")
    if content_id_raw is None:
        raise ValueError("Content item missing identifier")

    payload = {
        "learner_id": learner_id,
        "content_id": int(content_id_raw),
        "score": score,
        "time_spent_seconds": int(time_spent),
        "hints_used": hints,
    }

    response = client.post("/sessions", json=payload)
    if response.status_code >= 400:
        print(f"[warn] Failed to record session for {persona.name}: {response.text}")
        return

    profile = response.json()["profile"]
    topic_label = str(content_item["topic"]).replace("-", " ").title()
    trend_label = active_event.label if event_applies and active_event else "baseline"
    print(
        f"{persona.name:<10} | {topic_label:<18} | score {score:>4.2f} | hints {hints:>2} | "
        f"time {int(time_spent):>3}s | cluster {profile['cluster']:<9} | {trend_label}"
    )


def warmup_sessions(
    client: TestClient,
    personas: Sequence[LearnerPersona],
    cohort_map: Dict[str, int],
    content_index: Dict[str, List[Dict[str, Any]]],
    rng: random.Random,
    rounds: int,
) -> None:
    if rounds <= 0:
        return
    for _ in range(rounds):
        for persona in personas:
            content_item = pick_content(persona, content_index, rng, None)
            render_session(client, persona, cohort_map[persona.name], content_item, None, rng)
    print(f"Warm-up complete: generated {rounds * len(personas)} baseline sessions.\n")


def stream_sessions(
    client: TestClient,
    personas: Sequence[LearnerPersona],
    events: Sequence[SimulationEvent],
    pace: float,
    iterations: int,
    warmup_rounds: int,
) -> None:
    rng = random.Random()

    content_items = client.get("/content").json()
    if not content_items:
        raise RuntimeError("No content items available. Seed the database before running the simulator.")

    content_index = build_content_index(content_items)
    cohort_map = ensure_cohort(client, personas)

    warmup_sessions(client, personas, cohort_map, content_index, rng, warmup_rounds)

    event_cycle = itertools.cycle(events)
    active_event = next(event_cycle)
    remaining = active_event.iterations
    print(
        f"--- Cohort Pulse Simulator Online ---\n"
        f"Streaming sessions every {pace:.1f}s. Ctrl+C to stop.\n"
        f"Current focus: {active_event.label} — {active_event.description}\n"
    )

    count = 0
    try:
        while iterations == 0 or count < iterations:
            if remaining == 0:
                active_event = next(event_cycle)
                remaining = active_event.iterations
                print(
                    f"\n--- Scenario shift: {active_event.label} ---\n{active_event.description}\n"
                )

            persona = rng.choice(personas)
            content_item = pick_content(persona, content_index, rng, active_event)
            render_session(client, persona, cohort_map[persona.name], content_item, active_event, rng)

            count += 1
            remaining -= 1
            time.sleep(max(0.5, pace))
    except KeyboardInterrupt:
        print("\nStopping cohort pulse simulator.")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Stream synthetic learner activity to power the Command Center dashboard.",
    )
    parser.add_argument(
        "--pace",
        type=float,
        default=3.0,
        help="Seconds between generated sessions (minimum 0.5).",
    )
    parser.add_argument(
        "--iterations",
        type=int,
        default=0,
        help="Total number of sessions to emit; 0 runs indefinitely.",
    )
    parser.add_argument(
        "--warmup-rounds",
        type=int,
        default=1,
        help="Number of baseline passes across the cohort before live streaming.",
    )
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Clear prior simulated sessions for the managed personas before streaming.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    seed_static_data()
    if args.reset:
        purge_simulation_state(PERSONAS)

    with TestClient(app) as client:
        stream_sessions(
            client,
            PERSONAS,
            EVENT_SEQUENCE,
            pace=args.pace,
            iterations=args.iterations,
            warmup_rounds=args.warmup_rounds,
        )


if __name__ == "__main__":
    main()
