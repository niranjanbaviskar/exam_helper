"""Micro note model."""
from sqlalchemy import Column, String, Integer, Text, JSON, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database.db import Base
from app.models.preparation import gen_uuid


class MicroNote(Base):
    __tablename__ = "micro_notes"
    id = Column(String, primary_key=True, default=gen_uuid)
    chapter_id = Column(String, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False)
    topic_id = Column(String, ForeignKey("topic_maps.id", ondelete="SET NULL"), nullable=True)
    topic = Column(String(500), nullable=True)
    card_type = Column(String(100), nullable=False)  # definition, formula, comparison, concept, steps, key_points, exam_qa
    title = Column(String(500), nullable=False)
    content = Column(JSON, nullable=False)
    importance = Column(String(50), default="medium")
    source_references = Column(JSON, default=list)
    sort_order = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    chapter = relationship("Chapter", back_populates="micro_notes")

