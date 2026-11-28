"""Preparations CRUD API."""
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.preparation import Preparation
from app.models.chapter import Chapter
from app.schemas.api_schemas import PreparationCreate, PreparationUpdate, PreparationResponse
from typing import List

router = APIRouter(tags=["preparations"])


@router.post("/preparations", response_model=PreparationResponse)
def create_preparation(data: PreparationCreate, db: Session = Depends(get_db)):
    prep = Preparation(
        id=str(uuid.uuid4()),
        title=data.title,
        subject=data.subject,
        exam_context=data.exam_context,
        exam_date=data.exam_date,
        overall_instructions=data.overall_instructions,
        preparation_style=data.preparation_style,
        status="draft"
    )
    db.add(prep)
    db.flush()
    
    # Create chapters
    for i in range(1, data.chapter_count + 1):
        ch = Chapter(
            id=str(uuid.uuid4()),
            preparation_id=prep.id,
            chapter_number=i,
            name=f"Chapter {i}",
            question_count=10,
            marks_distribution={"1-2": 3, "3-5": 4, "5-7": 3},
            difficulty_mix={"easy": 30, "medium": 50, "hard": 20},
            answer_depth="balanced",
            status="draft"
        )
        db.add(ch)
    
    db.commit()
    db.refresh(prep)
    return prep


@router.get("/preparations", response_model=List[PreparationResponse])
def list_preparations(db: Session = Depends(get_db)):
    return db.query(Preparation).order_by(Preparation.created_at.desc()).all()


@router.get("/preparations/{preparation_id}", response_model=PreparationResponse)
def get_preparation(preparation_id: str, db: Session = Depends(get_db)):
    prep = db.query(Preparation).filter(Preparation.id == preparation_id).first()
    if not prep:
        raise HTTPException(status_code=404, detail="Preparation not found")
    return prep


@router.patch("/preparations/{preparation_id}", response_model=PreparationResponse)
def update_preparation(preparation_id: str, data: PreparationUpdate, db: Session = Depends(get_db)):
    prep = db.query(Preparation).filter(Preparation.id == preparation_id).first()
    if not prep:
        raise HTTPException(status_code=404, detail="Preparation not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(prep, field, value)
    db.commit()
    db.refresh(prep)
    return prep


@router.delete("/preparations/{preparation_id}")
def delete_preparation(preparation_id: str, db: Session = Depends(get_db)):
    prep = db.query(Preparation).filter(Preparation.id == preparation_id).first()
    if not prep:
        raise HTTPException(status_code=404, detail="Preparation not found")
    db.delete(prep)
    db.commit()
    return {"deleted": True}

