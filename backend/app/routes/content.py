from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..dependencies import get_session
from ..models import ContentItem
from ..schemas import ContentOut

router = APIRouter(prefix="/content", tags=["content"])


@router.get("", response_model=list[ContentOut])
def list_content(session: Session = Depends(get_session)) -> list[ContentOut]:
    items = session.exec(select(ContentItem)).all()
    return [
        ContentOut(
            id=item.id,
            topic=item.topic,
            title=item.title,
            summary=item.summary,
            difficulty=item.difficulty,
            modality=item.modality,
            estimated_duration=item.estimated_duration,
        )
        for item in items
    ]


@router.get("/{content_id}", response_model=ContentOut)
def get_content(content_id: int, session: Session = Depends(get_session)) -> ContentOut:
    item = session.get(ContentItem, content_id)
    if not item:
        raise HTTPException(status_code=404, detail="Content not found")
    return ContentOut(
        id=item.id,
        topic=item.topic,
        title=item.title,
        summary=item.summary,
        difficulty=item.difficulty,
        modality=item.modality,
        estimated_duration=item.estimated_duration,
    )
