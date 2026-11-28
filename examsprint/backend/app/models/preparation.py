"""SQLAlchemy ORM models."""
import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from app.database.db import Base


def gen_uuid():
    return str(uuid.uuid4())


class Preparation(Base):
    __tablename__ = "preparations"
    id = Column(String, primary_key=True, default=gen_uuid)
    title = Column(String(255), nullable=False)
    subject = Column(String(255), nullable=False)
    exam_context = Column(Text, nullable=True)
    exam_date = Column(String(50), nullable=True)
    overall_instructions = Column(Text, nullable=True)
    preparation_style = Column(String(50), default="balanced")
    status = Column(String(50), default="draft")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    chapters = relationship("Chapter", back_populates="preparation", cascade="all, delete-orphan")
    jobs = relationship("GenerationJob", back_populates="preparation", cascade="all, delete-orphan")

