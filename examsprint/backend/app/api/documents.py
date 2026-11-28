"""Document upload and extraction API."""
import uuid
import os
import re
import logging
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.document import Document
from app.models.chapter import Chapter
from app.schemas.api_schemas import DocumentResponse
from app.services.extraction.extractor import extract_text
from app.config import settings
from typing import List
from pathlib import Path

logger = logging.getLogger(__name__)
router = APIRouter(tags=["documents"])

ALLOWED_EXTENSIONS = {".pdf", ".pptx", ".ppt", ".docx", ".doc", ".txt"}
ALLOWED_MIMES = {
    "application/pdf", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.ms-powerpoint", "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain"
}
MAX_UPLOAD_BYTES = settings.MAX_UPLOAD_MB * 1024 * 1024


def safe_filename(filename: str) -> str:
    """Generate a safe stored filename."""
    stem = Path(filename).stem
    ext = Path(filename).suffix.lower()
    safe_stem = re.sub(r'[^\w\-]', '_', stem)[:50]
    return f"{uuid.uuid4().hex}_{safe_stem}{ext}"


@router.post("/chapters/{chapter_id}/documents", response_model=List[DocumentResponse])
async def upload_documents(
    chapter_id: str,
    source_category: str = Form(default="notes"),
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db)
):
    chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter not found")

    upload_dir = settings.upload_path / chapter.preparation_id / chapter_id
    upload_dir.mkdir(parents=True, exist_ok=True)

    results = []
    for file in files:
        # Validate extension
        ext = Path(file.filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(status_code=400, detail=f"File type {ext} not supported. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")

        # Read and size check
        content = await file.read()
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=400, detail=f"File too large. Max {settings.MAX_UPLOAD_MB}MB.")

        stored_name = safe_filename(file.filename)
        stored_path = upload_dir / stored_name

        # Write file
        with open(str(stored_path), 'wb') as f:
            f.write(content)

        # Extract text
        file_type = ext.lstrip(".")
        try:
            extracted_text, page_count, meta = extract_text(str(stored_path), file_type)
            extraction_status = "success"
        except Exception as e:
            logger.warning(f"Extraction failed for {file.filename}: {e}")
            extracted_text = ""
            page_count = 0
            meta = {}
            extraction_status = "failed"

        # Save document record
        doc = Document(
            id=str(uuid.uuid4()),
            chapter_id=chapter_id,
            original_filename=file.filename,
            stored_filename=stored_name,
            stored_path=str(stored_path),
            source_category=source_category,
            file_type=file_type,
            file_size=len(content),
            extraction_status=extraction_status,
            extracted_text=extracted_text,
            page_count=page_count,
            extraction_metadata=str(meta)
        )
        db.add(doc)
        results.append(doc)

    db.commit()
    for doc in results:
        db.refresh(doc)
    return results


@router.get("/chapters/{chapter_id}/documents", response_model=List[DocumentResponse])
def list_documents(chapter_id: str, db: Session = Depends(get_db)):
    return db.query(Document).filter(Document.chapter_id == chapter_id).all()


@router.delete("/documents/{document_id}")
def delete_document(document_id: str, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    # Remove file
    try:
        if os.path.exists(doc.stored_path):
            os.remove(doc.stored_path)
    except Exception as e:
        logger.warning(f"Could not delete file: {e}")
    db.delete(doc)
    db.commit()
    return {"deleted": True}

