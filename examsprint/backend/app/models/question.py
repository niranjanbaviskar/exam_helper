"""Question model."""
from sqlalchemy import Column, String, Integer, Text, JSON, Boolean, ForeignKey, DateTime, Float
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database.db import Base
from app.models.preparation import gen_uuid


class Question(Base):
    __tablename__ = "questions"
    id = Column(String, primary_key=True, default=gen_uuid)
    chapter_id = Column(String, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False)
    topic_id = Column(String, ForeignKey("topic_maps.id", ondelete="SET NULL"), nullable=True)
    topic_name = Column(String(500), nullable=True)
    question_text = Column(Text, nullable=False)
    marks = Column(Integer, nullable=False)
    difficulty = Column(String(50), default="medium")
    question_type = Column(String(100), nullable=True)
    answer_text = Column(Text, nullable=True)
    answer_points = Column(JSON, default=list)
    formula_example = Column(Text, nullable=True)
    diagram_description = Column(Text, nullable=True)
    source_references = Column(JSON, default=list)
    origin_type = Column(String(50), default="ai-inferred")  # pyq-derived, source-based, ai-inferred
    confidence = Column(Float, default=0.8)
    validation_status = Column(String(50), default="pending")
    validation_flags = Column(JSON, default=list)
    is_saved = Column(Boolean, default=False)
    is_edited = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    chapter = relationship("Chapter", back_populates="questions")

