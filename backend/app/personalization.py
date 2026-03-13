from __future__ import annotations

import random
from collections import Counter
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np
import pandas as pd
from sklearn.cluster import MiniBatchKMeans
from sklearn.preprocessing import StandardScaler

from .config import get_settings
from .models import (
    ContentItem,
    DifficultyEnum,
    Learner,
    LearningSession,
    ModalityEnum,
    ResourceItem,
)
from .schemas import LearnerProfile, Recommendation


@dataclass
class ProfileMetrics:
    accuracy: float
    avg_time_seconds: float
    hint_rate: float
    streak: int
    sessions_completed: int
    recent_topics: List[str]
    mastery_score: float


class AdaptiveEngine:
    """Encapsulates learner profiling and personalized content selection."""

    def __init__(self, seed: int = 42) -> None:
        settings = get_settings()
        self.random = random.Random(settings.clustering_seed if settings else seed)
        self.scaler = StandardScaler()
        self.clusterer = MiniBatchKMeans(n_clusters=3, random_state=seed)
        base_df = self._synthetic_population(sample_size=600, seed=seed)
        features = base_df[["accuracy", "avg_time_seconds", "hint_rate"]]
        scaled_features = self.scaler.fit_transform(features)
        self.clusterer.fit(scaled_features)
        self.cluster_labels = self._label_clusters()

    def _synthetic_population(self, sample_size: int, seed: int) -> pd.DataFrame:
        rng = np.random.default_rng(seed)
        accuracy = np.clip(rng.normal(loc=0.72, scale=0.18, size=sample_size), 0.05, 0.99)
        avg_time = np.clip(rng.normal(loc=65, scale=28, size=sample_size), 12, 220)
        hint_rate = np.clip(rng.beta(a=2, b=5, size=sample_size), 0.0, 1.0)
        data = pd.DataFrame(
            {
                "accuracy": accuracy,
                "avg_time_seconds": avg_time,
                "hint_rate": hint_rate,
            }
        )
        # introduce archetypes
        struggling_idx = rng.choice(sample_size, size=sample_size // 4, replace=False)
        data.loc[struggling_idx, ["accuracy", "avg_time_seconds", "hint_rate"]] = [
            0.38,
            145,
            0.52,
        ]
        advanced_idx = rng.choice(sample_size, size=sample_size // 5, replace=False)
        data.loc[advanced_idx, ["accuracy", "avg_time_seconds", "hint_rate"]] = [
            0.91,
            32,
            0.05,
        ]
        return data

    def _label_clusters(self) -> dict[int, str]:
        centers = self.scaler.inverse_transform(self.clusterer.cluster_centers_)
        mapping: dict[int, str] = {}
        for cluster_id, (acc, avg_time, hint_rate) in enumerate(centers):
            if acc < 0.55 or hint_rate > 0.35:
                mapping[cluster_id] = "struggling"
            elif acc > 0.82 and avg_time < 55 and hint_rate < 0.12:
                mapping[cluster_id] = "advanced"
            else:
                mapping[cluster_id] = "steady"
        return mapping

    def _compute_metrics(self, sessions: Sequence[LearningSession]) -> ProfileMetrics:
        if not sessions:
            return ProfileMetrics(
                accuracy=0.0,
                avg_time_seconds=0.0,
                hint_rate=0.0,
                streak=0,
                sessions_completed=0,
                recent_topics=[],
                mastery_score=0.0,
            )

        scores = [session.score for session in sessions]
        times = [session.time_spent_seconds for session in sessions]
        hints = [session.hints_used for session in sessions]

        # Compute streak: count consecutive sessions with improving score trend
        streak = 0
        if len(scores) > 1:
            for prev, cur in zip(scores[:-1], scores[1:]):
                if cur >= prev:
                    streak += 1
                else:
                    streak = 0
        recent_topics = [session.content.topic for session in sessions[-5:]]
        max_time = max(max(times), 1)
        mastery_score = float(
            np.clip(np.mean(scores) * 0.7 + (1 - np.mean(times) / max_time), 0.0, 1.0)
        )

        return ProfileMetrics(
            accuracy=float(np.mean(scores)),
            avg_time_seconds=float(np.mean(times)),
            hint_rate=float(sum(hints) / max(len(hints), 1)),
            streak=streak,
            sessions_completed=len(sessions),
            recent_topics=recent_topics,
            mastery_score=mastery_score,
        )

    def _predict_cluster(self, metrics: ProfileMetrics) -> str:
        if metrics.accuracy >= 0.9 and (metrics.avg_time_seconds or 0.0) <= 50 and metrics.hint_rate <= 0.1:
            return "advanced"
        if metrics.accuracy <= 0.5 or metrics.hint_rate >= 0.4 or (metrics.avg_time_seconds or 0.0) >= 120:
            return "struggling"
        vector = np.array([[metrics.accuracy, metrics.avg_time_seconds or 60.0, metrics.hint_rate]])
        scaled = self.scaler.transform(vector)
        cluster_id = int(self.clusterer.predict(scaled)[0])
        return self.cluster_labels.get(cluster_id, "steady")

    def build_profile(self, learner: Learner, sessions: Sequence[LearningSession], recommendations: List[Recommendation]) -> LearnerProfile:
        metrics = self._compute_metrics(sessions)
        cluster = self._predict_cluster(metrics)

        narrative = self._compose_narrative(cluster, metrics)

        return LearnerProfile(
            learner_id=learner.id,
            cluster=cluster,
            accuracy=round(metrics.accuracy, 3),
            avg_time_seconds=round(metrics.avg_time_seconds, 1),
            hint_rate=round(metrics.hint_rate, 3),
            streak=metrics.streak,
            sessions_completed=metrics.sessions_completed,
            recent_topics=metrics.recent_topics,
            mastery_score=round(metrics.mastery_score, 3),
            recommendations=recommendations,
            narrative=narrative,
        )

    def choose_next_activity(
        self,
        profile: LearnerProfile,
        available_content: Sequence[ContentItem],
        attempted_content_ids: set[int],
        preferred_topics: Optional[Sequence[str]] = None,
    ) -> Tuple[ContentItem, str]:
        if not available_content:
            raise ValueError("No content available to select from")

        difficulty_priority: List[DifficultyEnum]
        if profile.cluster == "struggling":
            difficulty_priority = [DifficultyEnum.easy, DifficultyEnum.medium]
        elif profile.cluster == "advanced":
            difficulty_priority = [DifficultyEnum.hard, DifficultyEnum.challenge, DifficultyEnum.medium]
        else:
            difficulty_priority = [DifficultyEnum.medium, DifficultyEnum.easy, DifficultyEnum.hard]

        unattempted = [c for c in available_content if c.id not in attempted_content_ids]
        pool = unattempted or list(available_content)

        topic_scoped_pool = pool
        if preferred_topics:
            topic_matches = [c for c in pool if c.topic in preferred_topics]
            if topic_matches:
                topic_scoped_pool = topic_matches

        def pick_for_pool(pool_choice: Sequence[ContentItem]) -> Optional[ContentItem]:
            for difficulty in difficulty_priority:
                matches = [c for c in pool_choice if c.difficulty == difficulty]
                if matches:
                    return self.random.choice(matches)
            return None

        selected: Optional[ContentItem] = pick_for_pool(topic_scoped_pool)
        if not selected and preferred_topics:
            selected = pick_for_pool(pool)

        if not selected:
            if profile.cluster == "struggling":
                difficulty_rank = {
                    DifficultyEnum.easy: 0,
                    DifficultyEnum.medium: 1,
                    DifficultyEnum.hard: 2,
                    DifficultyEnum.challenge: 3,
                }
                selected = min(pool, key=lambda c: difficulty_rank.get(c.difficulty, 99))
            else:
                selected = self.random.choice(pool)

        rationale = self._content_rationale(profile, selected)
        return selected, rationale

    def generate_feedback(self, profile: LearnerProfile, last_session: Optional[LearningSession]) -> str:
        if not last_session:
            return "Let's get started with a diagnostic activity to learn more about you!"

        base = []
        if profile.cluster == "struggling":
            base.append("I noticed the last exercise was challenging.")
            if last_session.hints_used:
                base.append("Great job using hints — that's how mastery grows.")
            base.append("We'll reinforce the concept with visuals and guided steps next.")
        elif profile.cluster == "advanced":
            base.append("You're cruising through these challenges!")
            if last_session.score > 0.9:
                base.append("Let's raise the bar with a real-world case study.")
            else:
                base.append("We'll mix in a stretch activity to keep things exciting.")
        else:
            base.append("Solid progress so far.")
            if last_session.score < profile.accuracy:
                base.append("We'll revisit a key idea with a slightly different format.")
            else:
                base.append("Expect a balanced mix of practice and reflection next.")
        return " ".join(base)

    def build_recommendations(
        self,
        profile: LearnerProfile,
        resources: Sequence[ResourceItem],
        focus_topic: Optional[str],
        weak_topics: Sequence[str],
    ) -> List[Recommendation]:
        if not resources:
            return []

        prioritized: List[ResourceItem] = []
        inserted_ids: set[int] = set()

        for topic in weak_topics:
            for res in resources:
                if res.topic == topic and id(res) not in inserted_ids:
                    prioritized.append(res)
                    inserted_ids.add(id(res))

        if focus_topic and focus_topic not in weak_topics:
            for res in resources:
                if res.topic == focus_topic and id(res) not in inserted_ids:
                    prioritized.append(res)
                    inserted_ids.add(id(res))

        for res in resources:
            if id(res) not in inserted_ids:
                prioritized.append(res)
                inserted_ids.add(id(res))

        recs: List[Recommendation] = []
        for resource in prioritized[:5]:
            reason = self._recommendation_reason(profile, resource, weak_topics)
            recs.append(
                Recommendation(
                    title=resource.title,
                    url=resource.url,
                    modality=resource.modality,
                    difficulty=resource.difficulty,
                    reason=reason,
                )
            )
        return recs

    def _content_rationale(self, profile: LearnerProfile, content: ContentItem) -> str:
        if profile.cluster == "struggling":
            if content.modality in {ModalityEnum.video, ModalityEnum.interactive}:
                return "Switching to a visual, step-by-step format to reinforce confidence."
            return "Focusing on core skills with supportive practice."
        if profile.cluster == "advanced":
            if content.difficulty in {DifficultyEnum.hard, DifficultyEnum.challenge}:
                return "Stretch goal unlocked to keep your curiosity engaged."
            return "Quick skill check before we jump into a challenge."
        if content.difficulty == DifficultyEnum.medium:
            return "Balanced practice chosen to solidify your steady progress."
        return "Adapting pace to keep you in the learning sweet spot."

    def _compose_narrative(self, cluster: str, metrics: ProfileMetrics) -> str:
        accuracy_pct = int(metrics.accuracy * 100)
        hint_pct = int(metrics.hint_rate * 100)
        if cluster == "struggling":
            return (
                f"You're building momentum. Accuracy sits at {accuracy_pct}% with hints in {hint_pct}% of attempts. "
                "We'll reinforce foundations with friendly, guided practice."
            )
        if cluster == "advanced":
            return (
                f"Fantastic work! With {accuracy_pct}% accuracy and quick completion times, "
                "you're ready for exploratory and project-based challenges."
            )
        return (
            f"Consistency looks great at {accuracy_pct}% accuracy. We'll mix medium-difficulty practice "
            "with targeted reviews to keep your growth curve steady."
        )

    def _recommendation_reason(
        self,
        profile: LearnerProfile,
        resource: ResourceItem,
        weak_topics: Sequence[str],
    ) -> str:
        base = {
            "struggling": "Reinforces fundamentals with supportive scaffolding.",
            "steady": "Extends your understanding with applied examples.",
            "advanced": "Invites deeper exploration and creative application.",
        }
        cluster_reason = base.get(profile.cluster, "Supports your personalized pathway.")
        if resource.topic in weak_topics:
            return (
                f"Focused on strengthening your {resource.topic.replace('-', ' ')} skills. "
                f"{cluster_reason} Delivered via {resource.modality.value} format."
            )
        return f"{cluster_reason} Tailored via {resource.modality.value} format."


def attempted_content_set(sessions: Sequence[LearningSession]) -> set[int]:
    return {session.content_id for session in sessions}


def session_focus_topic(sessions: Sequence[LearningSession]) -> Optional[str]:
    if not sessions:
        return None
    topic_counts = Counter(session.content.topic for session in sessions)
    if not topic_counts:
        return None
    return topic_counts.most_common(1)[0][0]


def weak_topics_from_history(
    sessions: Sequence[LearningSession],
    min_attempts: int = 2,
) -> List[str]:
    if not sessions:
        return []

    stats: Dict[str, Dict[str, float]] = {}
    for session in sessions:
        if not session.content or not session.content.topic:
            continue
        topic = session.content.topic
        topic_stats = stats.setdefault(topic, {"total": 0, "success": 0})
        topic_stats["total"] += 1
        if session.score >= 0.6:
            topic_stats["success"] += 1

    scored: List[Tuple[float, str, float]] = []
    for topic, topic_stats in stats.items():
        total = topic_stats["total"]
        success = topic_stats["success"]
        accuracy = success / total if total else 0.0
        if total >= min_attempts:
            scored.append((accuracy, topic, total))

    if not scored:
        return sorted(stats.keys())

    scored.sort(key=lambda item: (item[0], -item[2]))
    return [topic for _, topic, _ in scored]


def profile_from_history(
    engine: AdaptiveEngine,
    learner: Learner,
    sessions: Sequence[LearningSession],
    resources: Sequence[ResourceItem],
) -> LearnerProfile:
    focus_topic = session_focus_topic(sessions)
    dummy_profile = engine.build_profile(learner, sessions, [])
    weak_topics = weak_topics_from_history(sessions)
    recs = engine.build_recommendations(dummy_profile, resources, focus_topic, weak_topics)
    return engine.build_profile(learner, sessions, recs)


def select_content(
    engine: AdaptiveEngine,
    profile: LearnerProfile,
    content_catalog: Sequence[ContentItem],
    sessions: Sequence[LearningSession],
) -> Tuple[ContentItem, str]:
    attempted = attempted_content_set(sessions)
    weak_topics = weak_topics_from_history(sessions)
    return engine.choose_next_activity(
        profile,
        content_catalog,
        attempted,
        preferred_topics=weak_topics,
    )
