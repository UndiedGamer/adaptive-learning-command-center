from __future__ import annotations

from sqlmodel import select

from .db import session_scope
from .models import ContentItem, DifficultyEnum, Learner, ModalityEnum, ResourceItem


CONTENT_SEED = [
    {
        "topic": "fractions",
        "title": "Equivalent Fractions Lab",
        "summary": "Visual activity using number lines and fraction tiles to build Grade 9 intuition.",
        "subject": "Mathematics",
        "difficulty": DifficultyEnum.easy,
        "modality": ModalityEnum.interactive,
        "estimated_duration": 10,
        "metadata_tags": "grade9,visual",
    },
    {
        "topic": "fractions",
        "title": "Fraction Word Problems Workshop",
        "summary": "Guided Grade 9 practice applying fraction operations to real-world scenarios.",
        "subject": "Mathematics",
        "difficulty": DifficultyEnum.medium,
        "modality": ModalityEnum.quiz,
        "estimated_duration": 15,
        "metadata_tags": "grade9,application",
    },
    {
        "topic": "fractions",
        "title": "Mixed Numbers Challenge Set",
        "summary": "Higher-rigor problem set on converting and operating with mixed numbers for Grade 9.",
        "subject": "Mathematics",
        "difficulty": DifficultyEnum.hard,
        "modality": ModalityEnum.quiz,
        "estimated_duration": 18,
        "metadata_tags": "grade9,challenge",
    },
    {
        "topic": "climate-change",
        "title": "Climate Change Evidence Explorer",
        "summary": "Grade 10 reading with embedded data visuals explaining greenhouse gas trends.",
        "subject": "Science",
        "difficulty": DifficultyEnum.medium,
        "modality": ModalityEnum.article,
        "estimated_duration": 14,
        "metadata_tags": "grade10,data-literacy",
    },
    {
        "topic": "climate-change",
        "title": "Climate Debate Simulation",
        "summary": "Interactive Grade 10 debate prep analyzing mitigation vs. adaptation strategies.",
        "subject": "Science",
        "difficulty": DifficultyEnum.challenge,
        "modality": ModalityEnum.interactive,
        "estimated_duration": 22,
        "metadata_tags": "grade10,discussion",
    },
]

RESOURCES_SEED = [
    {
        "topic": "fractions",
        "title": "Khan Academy: Fractions Basics",
        "url": "https://www.khanacademy.org/math/arithmetic/fractions",
        "description": "Grade 9-friendly videos and practice on core fraction skills.",
        "modality": ModalityEnum.video,
        "difficulty": DifficultyEnum.easy,
    },
    {
        "topic": "fractions",
        "title": "Fraction Word Problem Organizer",
        "url": "https://teacher.desmos.com/collection/fraction-models",
        "description": "Interactive organizers for modeling fraction reasoning.",
        "modality": ModalityEnum.interactive,
        "difficulty": DifficultyEnum.medium,
    },
    {
        "topic": "climate-change",
        "title": "NASA Climate Data Stories",
        "url": "https://climate.nasa.gov/",
        "description": "Grade 10 articles and visualizations covering current climate evidence.",
        "modality": ModalityEnum.article,
        "difficulty": DifficultyEnum.medium,
    },
    {
        "topic": "climate-change",
        "title": "En-ROADS Climate Simulator",
        "url": "https://en-roads.climateinteractive.org/",
        "description": "Interactive model for testing policy decisions and climate outcomes.",
        "modality": ModalityEnum.interactive,
        "difficulty": DifficultyEnum.hard,
    },
]

LEARNER_SEED = [
    {"name": "Rahul", "grade_level": "Grade 9"},
    {"name": "Aisha", "grade_level": "Grade 10"},
]


def seed_static_data() -> None:
    with session_scope() as session:
        for content in CONTENT_SEED:
            exists = session.exec(
                select(ContentItem).where(
                    ContentItem.title == content["title"],
                    ContentItem.topic == content["topic"],
                )
            ).first()
            if not exists:
                session.add(ContentItem(**content))

        for resource in RESOURCES_SEED:
            exists = session.exec(
                select(ResourceItem).where(
                    ResourceItem.title == resource["title"],
                    ResourceItem.topic == resource["topic"],
                )
            ).first()
            if not exists:
                session.add(ResourceItem(**resource))

        for learner in LEARNER_SEED:
            exists = session.exec(select(Learner).where(Learner.name == learner["name"])).first()
            if not exists:
                session.add(Learner(**learner))
