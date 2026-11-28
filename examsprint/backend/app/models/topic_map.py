"""Topic map model."""
from sqlalchemy import Column, String, Text, JSON, Boolean, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database.db import Base
from app.models.preparation import gen_uuid


class TopicMap(Base):
    __tablename__ = "topic_maps"
    id = Column(String, primary_key=True, default=gen_uuid)
    chapter_id = Column(String, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False)
    topic = Column(String(500), nullable=False)
    subtopics = Column(JSON, default=list)
    summary = Column(Text, nullable=True)
    importance = Column(String(50), default="medium")
    evidence_references = Column(JSON, default=list)
    is_explicit = Column(Boolean, default=False)
    is_pyq_derived = Column(Boolean, default=False)
    is_teacher_priority = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    chapter = relationship("Chapter", back_populates="topic_maps")

