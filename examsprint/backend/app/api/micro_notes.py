"""Micro notes API."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.micro_note import MicroNote
from app.schemas.api_schemas import MicroNoteUpdate
from typing import List

router = APIRouter(tags=["micro_notes"])


@router.get("/chapters/{chapter_id}/micro-notes")
def get_micro_notes(chapter_id: str, db: Session = Depends(get_db)):
    return db.query(MicroNote).filter(MicroNote.chapter_id == chapter_id)\
             .order_by(MicroNote.sort_order).all()


@router.patch("/micro-notes/{card_id}")
def update_micro_note(card_id: str, data: MicroNoteUpdate, db: Session = Depends(get_db)):
    note = db.query(MicroNote).filter(MicroNote.id == card_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Card not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(note, field, value)
    db.commit()
    db.refresh(note)
    return note


@router.delete("/micro-notes/{card_id}")
def delete_micro_note(card_id: str, db: Session = Depends(get_db)):
    note = db.query(MicroNote).filter(MicroNote.id == card_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Card not found")
    db.delete(note)
    db.commit()
    return {"deleted": True}

