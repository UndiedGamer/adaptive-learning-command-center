from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from .models import DifficultyEnum, ModalityEnum


class LearnerCreate(BaseModel):
    name: str = Field(..., min_length=1)
    grade_level: Optional[str] = None


class LearnerSummary(BaseModel):
    id: int
    name: str
    grade_level: Optional[str]
    created_at: datetime
    last_cluster: Optional[str] = None
    last_accuracy: Optional[float] = None
    last_avg_time: Optional[float] = None
    last_hint_rate: Optional[float] = None


class Recommendation(BaseModel):
    title: str
    url: Optional[str]
    modality: ModalityEnum
    difficulty: DifficultyEnum
    reason: str


class ContentOut(BaseModel):
    id: int
    topic: str
    title: str
    summary: str
    difficulty: DifficultyEnum
    modality: ModalityEnum
    estimated_duration: int
    rationale: Optional[str] = None


class LearnerProfile(BaseModel):
    learner_id: int
    cluster: str
    accuracy: float
    avg_time_seconds: float
    hint_rate: float
    streak: int
    sessions_completed: int
    recent_topics: List[str]
    mastery_score: float
    recommendations: List[Recommendation] = []
    narrative: str


class LearnerResponse(BaseModel):
    learner: LearnerSummary
    profile: LearnerProfile


class SessionSummary(BaseModel):
    id: int
    learner_id: int
    learner_name: str
    content_id: int
    content_title: str
    content_topic: str
    score: float
    time_spent_seconds: int
    hints_used: int
    completed_at: datetime
    difficulty_presented: DifficultyEnum
    modality_presented: ModalityEnum


class SessionCreate(BaseModel):
    learner_id: int
    content_id: int
    score: float = Field(..., ge=0.0, le=1.0)
    time_spent_seconds: int = Field(..., ge=0)
    hints_used: int = Field(..., ge=0)


class SessionResponse(BaseModel):
    content: ContentOut
    feedback: str
    profile: LearnerProfile


class ProfileResponse(BaseModel):
    profile: LearnerProfile


class RecommendationResponse(BaseModel):
    learner_id: int
    resources: List[Recommendation]


class QuizQuestion(BaseModel):
    prompt: str
    choices: List[str]
    correct_index: int = Field(..., ge=0)
    hint: Optional[str] = None


class QuizResponse(BaseModel):
    topic: str
    questions: List[QuizQuestion]


class QuizAttemptCreate(BaseModel):
    learner_id: int
    content_id: int
    score: float = Field(..., ge=0.0, le=1.0)
    total_time_seconds: int = Field(..., ge=0)
    answer_changes: int = Field(..., ge=0)
    hints_used: int = Field(..., ge=0)
    question_count: int = Field(10, ge=1, le=25)
