"""Chapter model."""
from sqlalchemy import Column, String, Integer, Text, JSON, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database.db import Base
from app.models.preparation import gen_uuid


class Chapter(Base):
    __tablename__ = "chapters"
    id = Column(String, primary_key=True, default=gen_uuid)
    preparation_id = Column(String, ForeignKey("preparations.id", ondelete="CASCADE"), nullable=False)
    chapter_number = Column(Integer, nullable=False)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    question_count = Column(Integer, default=10)
    marks_distribution = Column(JSON, default=lambda: {"1-2": 3, "3-5": 4, "5-7": 3})
    difficulty_mix = Column(JSON, default=lambda: {"easy": 30, "medium": 50, "hard": 20})
    answer_depth = Column(String(50), default="balanced")
    status = Column(String(50), default="draft")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    preparation = relationship("Preparation", back_populates="chapters")
    documents = relationship("Document", back_populates="chapter", cascade="all, delete-orphan")
    questions = relationship("Question", back_populates="chapter", cascade="all, delete-orphan")
    micro_notes = relationship("MicroNote", back_populates="chapter", cascade="all, delete-orphan")
    topic_maps = relationship("TopicMap", back_populates="chapter", cascade="all, delete-orphan")
    jobs = relationship("GenerationJob", back_populates="chapter", cascade="all, delete-orphan")

