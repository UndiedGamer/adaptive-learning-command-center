from datetime import datetime
from enum import Enum
from typing import Optional

from sqlalchemy.orm import Mapped
from sqlmodel import Field, Relationship, SQLModel


class DifficultyEnum(str, Enum):
    easy = "easy"
    medium = "medium"
    hard = "hard"
    challenge = "challenge"


class ModalityEnum(str, Enum):
    quiz = "quiz"
    video = "video"
    article = "article"
    interactive = "interactive"


class Learner(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    grade_level: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)
    last_cluster: Optional[str] = Field(default=None, index=True)
    last_accuracy: Optional[float] = Field(default=None)
    last_avg_time: Optional[float] = Field(default=None)
    last_hint_rate: Optional[float] = Field(default=None)

    sessions: Mapped[list["LearningSession"]] = Relationship(back_populates="learner")
    quiz_attempts: Mapped[list["QuizAttempt"]] = Relationship(back_populates="learner")


class ContentItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    topic: str = Field(index=True)
    title: str
    summary: str
    subject: str = Field(default="General")
    difficulty: DifficultyEnum = Field(default=DifficultyEnum.medium, index=True)
    modality: ModalityEnum = Field(default=ModalityEnum.quiz, index=True)
    estimated_duration: int = Field(default=10, description="Duration in minutes")
    metadata_tags: str = Field(default="")

    sessions: Mapped[list["LearningSession"]] = Relationship(back_populates="content")
    quiz_attempts: Mapped[list["QuizAttempt"]] = Relationship(back_populates="content")


class ResourceItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    topic: str = Field(index=True)
    title: str
    url: str
    description: str
    modality: ModalityEnum = Field(default=ModalityEnum.article)
    difficulty: DifficultyEnum = Field(default=DifficultyEnum.medium)


class LearningSession(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    learner_id: int = Field(foreign_key="learner.id")
    content_id: int = Field(foreign_key="contentitem.id")
    score: float = Field(default=0.0, ge=0.0, le=1.0)
    completed_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)
    time_spent_seconds: int = Field(default=0, ge=0)
    hints_used: int = Field(default=0, ge=0)
    difficulty_presented: DifficultyEnum = Field(default=DifficultyEnum.medium)
    modality_presented: ModalityEnum = Field(default=ModalityEnum.quiz)

    learner: Mapped["Learner"] = Relationship(back_populates="sessions")
    content: Mapped["ContentItem"] = Relationship(back_populates="sessions")


class QuizAttempt(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    learner_id: int = Field(foreign_key="learner.id")
    content_id: int = Field(foreign_key="contentitem.id")
    topic: str = Field(index=True)
    question_count: int = Field(default=10, ge=1)
    score: float = Field(default=0.0, ge=0.0, le=1.0)
    total_time_seconds: int = Field(default=0, ge=0)
    answer_changes: int = Field(default=0, ge=0)
    hints_used: int = Field(default=0, ge=0)
    recorded_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)

    learner: Mapped["Learner"] = Relationship(back_populates="quiz_attempts")
    content: Mapped["ContentItem"] = Relationship(back_populates="quiz_attempts")
