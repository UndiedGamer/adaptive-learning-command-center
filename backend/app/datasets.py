from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Dict, Iterable, Optional

import pandas as pd
from pandas import DataFrame
from sqlmodel import Session, select

from .config import get_settings
from .db import session_scope
from .models import (
    ContentItem,
    DifficultyEnum,
    Learner,
    LearningSession,
    ModalityEnum,
    ResourceItem,
)


logger = logging.getLogger(__name__)


@dataclass
class NormalizedInteraction:
    learner_id: str
    content_id: str
    score: float
    time_spent_seconds: int
    hints_used: int
    completed_at: datetime
    topic: str
    difficulty: DifficultyEnum
    modality: ModalityEnum


Loader = Callable[[Path, Optional[int]], DataFrame]


def _ensure_datetime(value: object) -> datetime:
    if isinstance(value, datetime):
        return value
    if isinstance(value, (int, float)):
        # assume unix timestamp seconds
        return datetime.fromtimestamp(float(value), tz=timezone.utc)
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value)
        except ValueError:
            try:
                return datetime.strptime(value, "%Y-%m-%d %H:%M:%S")
            except ValueError:
                return datetime.now(tz=timezone.utc)
    return datetime.now(tz=timezone.utc)


def _to_difficulty(value: object, default: DifficultyEnum = DifficultyEnum.medium) -> DifficultyEnum:
    if isinstance(value, DifficultyEnum):
        return value
    if isinstance(value, str):
        normalized = value.strip().lower()
        mapping: Dict[str, DifficultyEnum] = {
            "easy": DifficultyEnum.easy,
            "medium": DifficultyEnum.medium,
            "moderate": DifficultyEnum.medium,
            "normal": DifficultyEnum.medium,
            "hard": DifficultyEnum.hard,
            "difficult": DifficultyEnum.hard,
            "challenge": DifficultyEnum.challenge,
            "challenging": DifficultyEnum.challenge,
            "advanced": DifficultyEnum.challenge,
        }
        return mapping.get(normalized, default)
    if isinstance(value, (int, float)):
        bucket = float(value)
        if bucket <= 0.33:
            return DifficultyEnum.easy
        if bucket <= 0.66:
            return DifficultyEnum.medium
        if bucket <= 0.9:
            return DifficultyEnum.hard
        return DifficultyEnum.challenge
    return default


def _to_modality(value: object, default: ModalityEnum = ModalityEnum.quiz) -> ModalityEnum:
    if isinstance(value, ModalityEnum):
        return value
    if isinstance(value, str):
        normalized = value.strip().lower()
        mapping: Dict[str, ModalityEnum] = {
            "quiz": ModalityEnum.quiz,
            "assessment": ModalityEnum.quiz,
            "video": ModalityEnum.video,
            "lect": ModalityEnum.video,
            "article": ModalityEnum.article,
            "reading": ModalityEnum.article,
            "interactive": ModalityEnum.interactive,
            "simulation": ModalityEnum.interactive,
        }
        for key, target in mapping.items():
            if normalized.startswith(key):
                return target
    return default


def _sanitize_score(value: object) -> float:
    if isinstance(value, (int, float)):
        score = float(value)
        if score > 1:
            # assume raw percentage
            score = score / 100.0
        return float(min(max(score, 0.0), 1.0))
    if isinstance(value, str) and value.strip() != "":
        try:
            return _sanitize_score(float(value))
        except ValueError:
            return 0.0
    return 0.0


def _sanitize_time(value: object) -> int:
    if isinstance(value, (int, float)):
        # assume seconds if value is reasonable; if too large, treat as milliseconds
        numeric = float(value)
        if numeric > 10_000:  # likely milliseconds
            numeric = numeric / 1000.0
        numeric = max(1.0, min(numeric, 60 * 60))
        return int(numeric)
    if isinstance(value, str) and value.strip():
        try:
            return _sanitize_time(float(value))
        except ValueError:
            return 60
    return 60


def _sanitize_hints(value: object) -> int:
    if isinstance(value, (int, float)):
        return int(max(0, min(int(value), 10)))
    if isinstance(value, str) and value.strip():
        try:
            return _sanitize_hints(float(value))
        except ValueError:
            return 0
    return 0


def _titleize_topic(topic: object) -> str:
    text = str(topic or "").replace("_", " ").replace("-", " ").strip()
    if not text:
        return "Learning Path"
    words = [word for word in text.split() if word]
    return " ".join(word.capitalize() if not word.isupper() else word for word in words) or "Learning Path"


def _humanize_identifier(identifier: object) -> str:
    text = str(identifier or "").strip()
    if not text:
        return ""
    tokens = [token for token in re.split(r"[-_]+", text) if token]
    if not tokens:
        return text
    last = tokens[-1]
    core_tokens = tokens[:-1]
    if last.isdigit():
        base = " ".join(token.capitalize() for token in core_tokens) or "Module"
        return f"{base} {last}".strip()
    return " ".join(token.capitalize() for token in tokens)


def _build_content_title(dataset_name: str, record: NormalizedInteraction) -> str:
    topic_title = _titleize_topic(record.topic)
    identifier = _humanize_identifier(record.content_id)
    dataset_label = dataset_name.replace("_", " ").replace("-", " ").title()

    if dataset_name == "synthetic":
        base = topic_title if topic_title else "Computer Science Concept"
        if identifier and identifier.lower().startswith(base.lower()):
            return f"{identifier} Lab"
        if identifier:
            return f"{base}: {identifier} Lab"
        return f"{base} Studio"

    if not identifier:
        return f"{topic_title} Practice" if topic_title else f"{dataset_label} Practice"

    if topic_title and topic_title.lower() in identifier.lower():
        return f"{identifier} Practice"

    base = topic_title if topic_title else dataset_label
    return f"{base}: {identifier}"


def _build_content_summary(dataset_name: str, record: NormalizedInteraction) -> str:
    topic_title = _titleize_topic(record.topic)
    dataset_label = dataset_name.replace("_", " ").replace("-", " ").title()
    focus_text = topic_title.lower() if topic_title else "this concept"
    return (
        f"Targeted practice on {focus_text} sourced from the {dataset_label} collection "
        f"(content ID {record.content_id})."
    )


def _normalize_dataframe(df: DataFrame, dataset_name: str) -> Iterable[NormalizedInteraction]:
    for _, row in df.iterrows():
        learner_id = str(row.get("learner_id"))
        content_id = str(row.get("content_id"))
        if not learner_id or learner_id.lower() == "nan":
            continue
        if not content_id or content_id.lower() == "nan":
            continue

        score = _sanitize_score(row.get("score", 0))
        time_spent = _sanitize_time(row.get("time_spent_seconds", 60))
        hints = _sanitize_hints(row.get("hints_used", 0))
        completed_at = _ensure_datetime(row.get("completed_at"))
        topic = str(row.get("topic") or dataset_name).strip() or dataset_name
        difficulty = _to_difficulty(row.get("difficulty"), default=DifficultyEnum.medium)
        modality = _to_modality(row.get("modality"), default=ModalityEnum.quiz)

        yield NormalizedInteraction(
            learner_id=learner_id,
            content_id=content_id,
            score=score,
            time_spent_seconds=time_spent,
            hints_used=hints,
            completed_at=completed_at,
            topic=topic,
            difficulty=difficulty,
            modality=modality,
        )


def _load_assistments(path: Path, limit: Optional[int]) -> DataFrame:
    df = pd.read_csv(path)
    if limit is not None:
        df = df.head(limit)

    if {"user_id", "problem_id", "correct"}.issubset(df.columns):
        renamed = df.rename(
            columns={
                "user_id": "learner_id",
                "problem_id": "content_id",
                "correct": "score",
                "ms_first_response": "time_spent_seconds",
                "hint_count": "hints_used",
            }
        )
    elif {"user_id", "sequence_id", "correct"}.issubset(df.columns):
        renamed = df.rename(
            columns={
                "user_id": "learner_id",
                "sequence_id": "content_id",
                "correct": "score",
            }
        )
    else:
        raise ValueError(
            "ASSISTments CSV must include either (user_id, problem_id, correct) or (user_id, sequence_id, correct)."
        )

    if "time_spent_seconds" not in renamed:
        if "ms_first_response" in df.columns:
            renamed["time_spent_seconds"] = df["ms_first_response"] / 1000.0
        else:
            renamed["time_spent_seconds"] = 90

    if "hints_used" not in renamed:
        if "hint_count" in df.columns:
            renamed["hints_used"] = df["hint_count"].fillna(0)
        elif "hints" in df.columns:
            renamed["hints_used"] = df["hints"].fillna(0)
        else:
            renamed["hints_used"] = 0

    if "completed_at" not in renamed:
        timestamp_col = None
        for candidate in ["start_time", "timestamp", "user_start_time", "log_time"]:
            if candidate in df.columns:
                timestamp_col = candidate
                break
        if timestamp_col:
            renamed["completed_at"] = pd.to_datetime(df[timestamp_col], errors="coerce")
        else:
            renamed["completed_at"] = pd.Timestamp.utcnow()

    if "topic" not in renamed:
        if "skill_name" in df.columns:
            renamed["topic"] = df["skill_name"].fillna("Assistments")
        elif "skill_builder" in df.columns:
            renamed["topic"] = df["skill_builder"].fillna("Assistments")
        else:
            renamed["topic"] = renamed["content_id"].apply(lambda value: f"skill_{value}")

    renamed["modality"] = "quiz"
    return renamed[
        [
            "learner_id",
            "content_id",
            "score",
            "time_spent_seconds",
            "hints_used",
            "completed_at",
            "topic",
            "modality",
        ]
    ]


def _load_ednet(path: Path, limit: Optional[int]) -> DataFrame:
    df = pd.read_csv(path)
    if limit is not None:
        df = df.head(limit)
    required = {"user_id", "item_id", "correct"}
    if not required.issubset(df.columns):
        raise ValueError("EdNet CSV must contain user_id, item_id, and correct columns.")
    renamed = df.rename(
        columns={
            "user_id": "learner_id",
            "item_id": "content_id",
            "correct": "score",
            "elapsed_time": "time_spent_seconds",
        }
    )
    if "time_spent_seconds" not in renamed:
        renamed["time_spent_seconds"] = df.get("elapsed_time", 60)
    if "completed_at" not in renamed:
        renamed["completed_at"] = pd.to_datetime(df.get("timestamp", pd.Timestamp.utcnow()), errors="coerce")
    renamed["topic"] = df.get("skill_id", "EdNet")
    renamed["modality"] = "quiz"
    return renamed[
        ["learner_id", "content_id", "score", "time_spent_seconds", "completed_at", "topic", "modality"]
    ].assign(hints_used=df.get("hint_count", 0))


def _load_riid(path: Path, limit: Optional[int]) -> DataFrame:
    df = pd.read_csv(path)
    if limit is not None:
        df = df.head(limit)
    required = {"user_id", "content_id", "answered_correctly"}
    if not required.issubset(df.columns):
        raise ValueError("Riiid data must contain user_id, content_id, answered_correctly columns.")
    renamed = df.rename(
        columns={
            "user_id": "learner_id",
            "answered_correctly": "score",
            "prior_question_elapsed_time": "time_spent_seconds",
        }
    )
    if "time_spent_seconds" not in renamed:
        renamed["time_spent_seconds"] = df.get("prior_question_elapsed_time", 60)
    if "completed_at" not in renamed:
        renamed["completed_at"] = pd.to_datetime(df.get("timestamp", pd.Timestamp.utcnow()), errors="coerce")
    renamed["topic"] = df.get("content_type_id", "Riiid")
    renamed["modality"] = df.get("content_type_id", "quiz").map({0: "video", 1: "quiz"}).fillna("quiz")
    renamed["hints_used"] = 0
    return renamed[
        [
            "learner_id",
            "content_id",
            "score",
            "time_spent_seconds",
            "hints_used",
            "completed_at",
            "topic",
            "modality",
        ]
    ]


def _load_oulad(path: Path, limit: Optional[int]) -> DataFrame:
    df = pd.read_csv(path)
    if limit is not None:
        df = df.head(limit)
    possible_user_cols = ["id_student", "user_id"]
    user_col = next((col for col in possible_user_cols if col in df.columns), None)
    if not user_col:
        raise ValueError("OULAD CSV must include 'id_student' or 'user_id'.")
    content_col = next((col for col in ["id_assessment", "id_activity", "assessment_id"] if col in df.columns), None)
    if not content_col:
        raise ValueError("OULAD CSV must include an assessment/activity identifier column.")

    renamed = df.rename(
        columns={
            user_col: "learner_id",
            content_col: "content_id",
            "score": "score",
            "grade": "score",
            "score_raw": "score",
        }
    )
    if "score" not in renamed:
        renamed["score"] = df.get("result", 1.0)
    if "time_spent_seconds" not in renamed:
        renamed["time_spent_seconds"] = df.get("time_spent", 120)
    if "completed_at" not in renamed:
        renamed["completed_at"] = pd.to_datetime(df.get("date_submission", pd.Timestamp.utcnow()), errors="coerce")
    renamed["hints_used"] = 0
    renamed["topic"] = df.get("module", "OULAD")
    renamed["modality"] = df.get("assessment_type", "quiz")
    return renamed[
        [
            "learner_id",
            "content_id",
            "score",
            "time_spent_seconds",
            "hints_used",
            "completed_at",
            "topic",
            "modality",
        ]
    ]


def _load_generic_csv(path: Path, limit: Optional[int]) -> DataFrame:
    df = pd.read_csv(path)
    required = {"learner_id", "content_id", "score"}
    if not required.issubset(df.columns):
        raise ValueError(
            "Generic CSV must include columns: learner_id, content_id, score."
        )
    if limit is not None:
        df = df.head(limit)
    defaults = {
        "time_spent_seconds": 90,
        "hints_used": 0,
        "topic": "External",
        "modality": "quiz",
        "completed_at": pd.Timestamp.utcnow(),
    }
    for column, value in defaults.items():
        if column not in df.columns:
            df[column] = value
    return df[
        [
            "learner_id",
            "content_id",
            "score",
            "time_spent_seconds",
            "hints_used",
            "completed_at",
            "topic",
            "modality",
        ]
    ]


def _generate_synthetic(limit: Optional[int]) -> DataFrame:
    count = limit or 200
    cs_topics = [
        "algorithms",
        "data-structures",
        "systems",
        "databases",
        "machine-learning",
        "software-engineering",
    ]
    modalities = ["quiz", "interactive", "video", "article"]

    learners = [f"cs-sim-{i % 60}" for i in range(count)]
    content = [
        f"{cs_topics[i % len(cs_topics)]}-module-{(i % 5) + 1}"
        for i in range(count)
    ]

    df = pd.DataFrame(
        {
            "learner_id": learners,
            "content_id": content,
            "score": [0.25 + 0.65 * ((i * 11) % 10) / 10.0 for i in range(count)],
            "time_spent_seconds": [75 + (i * 17) % 240 for i in range(count)],
            "hints_used": [(i * 2) % 5 for i in range(count)],
            "completed_at": pd.date_range(end=pd.Timestamp.utcnow(), periods=count, freq="45min"),
            "topic": [cs_topics[i % len(cs_topics)] for i in range(count)],
            "modality": [modalities[i % len(modalities)] for i in range(count)],
        }
    )
    return df


LOADER_REGISTRY: Dict[str, Loader] = {
    "assistments": _load_assistments,
    "ednet": _load_ednet,
    "riid": _load_riid,
    "oulad": _load_oulad,
    "csv": _load_generic_csv,
    "generic": _load_generic_csv,
    "synthetic": lambda _path, limit: _generate_synthetic(limit),
}


def seed_external_dataset() -> None:
    settings = get_settings()
    dataset_type = settings.dataset_type
    dataset_path_value = settings.dataset_path

    if not dataset_type and not dataset_path_value:
        logger.info("No external dataset configured; skipping ingestion.")
        return

    dataset_type = (dataset_type or "csv").strip().lower()
    loader = LOADER_REGISTRY.get(dataset_type)

    if loader is None:
        raise ValueError(
            f"Unsupported dataset_type '{dataset_type}'. Supported values: {', '.join(sorted(LOADER_REGISTRY))}"
        )

    path: Optional[Path] = None
    if dataset_type != "synthetic":
        if not dataset_path_value:
            raise ValueError("AI_TUTOR_DATASET_PATH must be set when dataset_type is not 'synthetic'.")
        path = Path(dataset_path_value).expanduser().resolve()
        if not path.exists():
            raise FileNotFoundError(f"Dataset file not found: {path}")

    logger.info(
        "Loading dataset '%s' from %s (limit=%s)",
        dataset_type,
        path if path else "synthetic generator",
        settings.dataset_sample_limit,
    )

    df = loader(path if path else Path("synthetic"), settings.dataset_sample_limit)
    if df.empty:
        logger.warning("Dataset produced no rows; skipping ingestion.")
        return

    interactions = list(_normalize_dataframe(df, dataset_name=dataset_type))
    logger.info("Normalized %s interaction rows from dataset '%s'.", len(interactions), dataset_type)

    _persist_interactions(interactions, dataset_name=dataset_type)


def _persist_interactions(records: Iterable[NormalizedInteraction], dataset_name: str) -> None:
    if not records:
        logger.info("No interactions to persist for dataset '%s'.", dataset_name)
        return

    inserted_sessions = 0
    created_learners = 0
    created_content = 0

    with session_scope() as session:
        learner_cache: Dict[str, Learner] = {}
        content_cache: Dict[str, ContentItem] = {}
        resource_cache: Dict[str, bool] = {}

        for record in records:
            learner = learner_cache.get(record.learner_id)
            if learner is None:
                learner, is_new_learner = _get_or_create_learner(
                    session, dataset_name, record.learner_id
                )
                learner_cache[record.learner_id] = learner
                if is_new_learner:
                    created_learners += 1

            content = content_cache.get(record.content_id)
            if content is None:
                content, is_new_content = _get_or_create_content(
                    session, dataset_name, record
                )
                content_cache[record.content_id] = content
                if is_new_content:
                    created_content += 1
                    _ensure_topic_resource(session, resource_cache, dataset_name, record)

            completed_at = record.completed_at.replace(tzinfo=None)
            existing_session = session.exec(
                select(LearningSession).where(
                    (LearningSession.learner_id == learner.id)
                    & (LearningSession.content_id == content.id)
                    & (LearningSession.completed_at == completed_at)
                )
            ).first()

            if existing_session:
                continue

            session.add(
                LearningSession(
                    learner_id=learner.id,
                    content_id=content.id,
                    score=record.score,
                    time_spent_seconds=record.time_spent_seconds,
                    hints_used=record.hints_used,
                    completed_at=completed_at,
                    difficulty_presented=record.difficulty,
                    modality_presented=record.modality,
                )
            )
            inserted_sessions += 1

    logger.info(
        "Ingestion complete for dataset '%s': %s learners, %s content items, %s sessions",
        dataset_name,
        created_learners,
        created_content,
        inserted_sessions,
    )


def _get_or_create_learner(
    session: Session, dataset_name: str, external_id: str
) -> tuple[Learner, bool]:
    name = f"{dataset_name}-{external_id}"
    learner = session.exec(select(Learner).where(Learner.name == name)).first()
    if learner:
        return learner, False

    learner = Learner(name=name, grade_level=f"Dataset {dataset_name}")
    session.add(learner)
    session.flush()
    return learner, True


def _normalize_metadata_tags(
    dataset_name: str, content_id: str, existing: Optional[str] = None
) -> str:
    tags = {tag.strip() for tag in (existing or "").split(",") if tag.strip()}
    tags.add(f"dataset:{dataset_name}")
    if content_id:
        tags.add(f"source:{content_id}")
    return ",".join(sorted(tags))


def _resolve_existing_content(
    session: Session, expected_title: str, dataset_name: str, record: NormalizedInteraction
) -> Optional[ContentItem]:
    source_tag = f"source:{record.content_id}"
    summary_fragment = f"content {record.content_id}"

    if source_tag:
        existing = session.exec(
            select(ContentItem).where(ContentItem.metadata_tags.contains(source_tag))
        ).first()
        if existing:
            return existing

    existing = session.exec(
        select(ContentItem).where(ContentItem.summary.contains(summary_fragment))
    ).first()
    if existing:
        return existing

    return session.exec(select(ContentItem).where(ContentItem.title == expected_title)).first()


def _get_or_create_content(
    session: Session, dataset_name: str, record: NormalizedInteraction
) -> tuple[ContentItem, bool]:
    title = _build_content_title(dataset_name, record)
    content = _resolve_existing_content(session, title, dataset_name, record)
    metadata_tags = _normalize_metadata_tags(dataset_name, record.content_id, existing=content.metadata_tags if content else None)
    summary = _build_content_summary(dataset_name, record)

    if content:
        updated = False
        if content.title != title:
            content.title = title
            updated = True
        if content.summary != summary:
            content.summary = summary
            updated = True
        if content.metadata_tags != metadata_tags:
            content.metadata_tags = metadata_tags
            updated = True
        if updated:
            session.add(content)
        return content, False

    estimated_duration = int(max(5, min(record.time_spent_seconds // 60 or 1, 30)))
    content = ContentItem(
        topic=record.topic,
        title=title,
        summary=summary,
        difficulty=record.difficulty,
        modality=record.modality,
        estimated_duration=estimated_duration,
        metadata_tags=metadata_tags,
    )
    session.add(content)
    session.flush()
    return content, True


def _ensure_topic_resource(
    session: Session,
    cache: Dict[str, bool],
    dataset_name: str,
    record: NormalizedInteraction,
) -> None:
    topic_key = record.topic.lower()
    if cache.get(topic_key):
        return

    existing = session.exec(
        select(ResourceItem).where(ResourceItem.topic == record.topic)
    ).first()
    if existing:
        cache[topic_key] = True
        return

    resource = ResourceItem(
        topic=record.topic,
        title=f"{record.topic.replace('-', ' ').title()} Refresher",
        url=f"https://learn.assistments.ai/skills/{record.content_id}",
        description=(
            f"Auto-generated resource derived from {dataset_name} skill {record.content_id}. "
            "Encourages targeted practice for this concept."
        ),
        modality=ModalityEnum.article,
        difficulty=record.difficulty,
    )
    session.add(resource)
    session.flush()
    cache[topic_key] = True
