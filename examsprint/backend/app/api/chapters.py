"""Chapters CRUD API."""
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.chapter import Chapter
from app.models.topic_map import TopicMap
from app.schemas.api_schemas import ChapterCreate, ChapterUpdate, ChapterResponse, TopicMapResponse
from typing import List

router = APIRouter(tags=["chapters"])


@router.post("/preparations/{preparation_id}/chapters", response_model=ChapterResponse)
def create_chapter(preparation_id: str, data: ChapterCreate, db: Session = Depends(get_db)):
    ch = Chapter(
        id=str(uuid.uuid4()),
        preparation_id=preparation_id,
        **data.model_dump()
    )
    db.add(ch)
    db.commit()
    db.refresh(ch)
    return ch


@router.get("/preparations/{preparation_id}/chapters", response_model=List[ChapterResponse])
def list_chapters(preparation_id: str, db: Session = Depends(get_db)):
    return db.query(Chapter).filter(Chapter.preparation_id == preparation_id)\
             .order_by(Chapter.chapter_number).all()


@router.get("/chapters/{chapter_id}", response_model=ChapterResponse)
def get_chapter(chapter_id: str, db: Session = Depends(get_db)):
    ch = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not ch:
        raise HTTPException(status_code=404, detail="Chapter not found")
    return ch


@router.patch("/chapters/{chapter_id}", response_model=ChapterResponse)
def update_chapter(chapter_id: str, data: ChapterUpdate, db: Session = Depends(get_db)):
    ch = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not ch:
        raise HTTPException(status_code=404, detail="Chapter not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(ch, field, value)
    db.commit()
    db.refresh(ch)
    return ch


@router.delete("/chapters/{chapter_id}")
def delete_chapter(chapter_id: str, db: Session = Depends(get_db)):
    ch = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not ch:
        raise HTTPException(status_code=404, detail="Chapter not found")
    db.delete(ch)
    db.commit()
    return {"deleted": True}


@router.get("/chapters/{chapter_id}/topics", response_model=List[TopicMapResponse])
def get_chapter_topics(chapter_id: str, db: Session = Depends(get_db)):
    return db.query(TopicMap).filter(TopicMap.chapter_id == chapter_id).all()

