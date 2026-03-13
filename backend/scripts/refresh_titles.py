from __future__ import annotations

import re
from datetime import datetime

from sqlmodel import select

from app.datasets import (
    NormalizedInteraction,
    _build_content_summary,
    _build_content_title,
    _normalize_metadata_tags,
)
from app.db import session_scope
from app.models import ContentItem

PATTERN = re.compile(r"Imported from (.+?) dataset \(content (.+?)\)", re.IGNORECASE)


def refresh_dataset_titles() -> int:
    updated = 0
    with session_scope() as session:
        items = session.exec(
            select(ContentItem).where(ContentItem.summary.contains("Imported from"))
        ).all()

        for item in items:
            summary = item.summary or ""
            match = PATTERN.search(summary)
            if not match:
                continue

            dataset_name = match.group(1).strip().lower()
            content_identifier = match.group(2).strip()

            record = NormalizedInteraction(
                learner_id="legacy",
                content_id=content_identifier,
                score=0.0,
                time_spent_seconds=int((item.estimated_duration or 10) * 60),
                hints_used=0,
                completed_at=datetime.utcnow(),
                topic=item.topic,
                difficulty=item.difficulty,
                modality=item.modality,
            )

            new_title = _build_content_title(dataset_name, record)
            new_summary = _build_content_summary(dataset_name, record)
            new_tags = _normalize_metadata_tags(
                dataset_name, content_identifier, existing=item.metadata_tags
            )

            if (
                item.title == new_title
                and item.summary == new_summary
                and item.metadata_tags == new_tags
            ):
                continue

            item.title = new_title
            item.summary = new_summary
            item.metadata_tags = new_tags
            session.add(item)
            updated += 1

        session.commit()
    return updated


if __name__ == "__main__":
    count = refresh_dataset_titles()
    print(f"Updated {count} content items.")
