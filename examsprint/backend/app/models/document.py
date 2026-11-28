"""Document model."""
from sqlalchemy import Column, String, Integer, Text, ForeignKey, DateTime, BigInteger
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database.db import Base
from app.models.preparation import gen_uuid


class Document(Base):
    __tablename__ = "documents"
    id = Column(String, primary_key=True, default=gen_uuid)
    chapter_id = Column(String, ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False)
    original_filename = Column(String(500), nullable=False)
    stored_filename = Column(String(500), nullable=False)
    stored_path = Column(Text, nullable=False)
    source_category = Column(String(100), nullable=False)  # notes, pptx, pyqs, teacher, pdf, txt
    file_type = Column(String(50), nullable=False)
    file_size = Column(BigInteger, nullable=False)
    extraction_status = Column(String(50), default="pending")
    extracted_text = Column(Text, nullable=True)
    page_count = Column(Integer, nullable=True)
    extraction_metadata = Column(Text, nullable=True)
    upload_timestamp = Column(DateTime, default=datetime.utcnow)
    chapter = relationship("Chapter", back_populates="documents")

