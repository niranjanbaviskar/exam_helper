"""Generation job model."""
from sqlalchemy import Column, String, Integer, Text, JSON, ForeignKey, DateTime, Float
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database.db import Base
from app.models.preparation import gen_uuid


class GenerationJob(Base):
    __tablename__ = "generation_jobs"
    id = Column(String, primary_key=True, default=gen_uuid)
    preparation_id = Column(String, ForeignKey("preparations.id", ondelete="CASCADE"), nullable=True)
    chapter_id = Column(String, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=True)
    stage = Column(String(100), nullable=True)
    progress = Column(Float, default=0.0)
    status = Column(String(50), default="pending")  # pending, running, complete, failed
    error = Column(Text, nullable=True)
    prompt_version = Column(String(50), nullable=True)
    model_name = Column(String(200), nullable=True)
    retry_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    preparation = relationship("Preparation", back_populates="jobs")
    chapter = relationship("Chapter", back_populates="jobs")

