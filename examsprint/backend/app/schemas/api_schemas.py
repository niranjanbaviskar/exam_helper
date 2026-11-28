"""Pydantic schemas for API request/response."""
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime


# --- Preparation schemas ---

class PreparationCreate(BaseModel):
    title: str
    subject: str
    chapter_count: int = Field(ge=1, le=20)
    exam_context: Optional[str] = None
    exam_date: Optional[str] = None
    overall_instructions: Optional[str] = None
    preparation_style: str = "balanced"


class PreparationUpdate(BaseModel):
    title: Optional[str] = None
    exam_context: Optional[str] = None
    exam_date: Optional[str] = None
    overall_instructions: Optional[str] = None
    preparation_style: Optional[str] = None
    status: Optional[str] = None


class PreparationResponse(BaseModel):
    id: str
    title: str
    subject: str
    exam_context: Optional[str]
    exam_date: Optional[str]
    overall_instructions: Optional[str]
    preparation_style: str
    status: str
    created_at: datetime
    updated_at: Optional[datetime]

    class Config:
        from_attributes = True


# --- Chapter schemas ---

class MarksDistribution(BaseModel):
    low: int = Field(default=3, description="1-2 mark questions")
    mid: int = Field(default=4, description="3-5 mark questions")
    high: int = Field(default=3, description="5-7 mark questions")


class ChapterCreate(BaseModel):
    chapter_number: int
    name: str
    description: Optional[str] = None
    question_count: int = Field(default=10, ge=1, le=50)
    marks_distribution: Optional[Dict[str, int]] = None
    difficulty_mix: Optional[Dict[str, int]] = None
    answer_depth: str = "balanced"


class ChapterUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    question_count: Optional[int] = None
    marks_distribution: Optional[Dict[str, int]] = None
    difficulty_mix: Optional[Dict[str, int]] = None
    answer_depth: Optional[str] = None
    status: Optional[str] = None


class ChapterResponse(BaseModel):
    id: str
    preparation_id: str
    chapter_number: int
    name: str
    description: Optional[str]
    question_count: int
    marks_distribution: Dict[str, Any]
    difficulty_mix: Dict[str, Any]
    answer_depth: str
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


# --- Document schemas ---

class DocumentResponse(BaseModel):
    id: str
    chapter_id: str
    original_filename: str
    source_category: str
    file_type: str
    file_size: int
    extraction_status: str
    page_count: Optional[int]
    upload_timestamp: datetime

    class Config:
        from_attributes = True


# --- Topic map schemas ---

class TopicMapResponse(BaseModel):
    id: str
    chapter_id: str
    topic: str
    subtopics: List[str]
    summary: Optional[str]
    importance: str
    is_pyq_derived: bool
    is_teacher_priority: bool
    is_explicit: bool

    class Config:
        from_attributes = True


# --- Question schemas ---

class QuestionUpdate(BaseModel):
    question_text: Optional[str] = None
    answer_text: Optional[str] = None
    answer_points: Optional[List[str]] = None
    marks: Optional[int] = None
    difficulty: Optional[str] = None
    is_saved: Optional[bool] = None


class QuestionResponse(BaseModel):
    id: str
    chapter_id: str
    topic_name: Optional[str]
    question_text: str
    marks: int
    difficulty: str
    question_type: Optional[str]
    answer_text: Optional[str]
    answer_points: List[Any]
    formula_example: Optional[str]
    diagram_description: Optional[str]
    source_references: List[Any]
    origin_type: str
    confidence: float
    validation_status: str
    validation_flags: List[Any]
    is_saved: bool
    is_edited: bool
    created_at: datetime

    class Config:
        from_attributes = True


# --- Micro note schemas ---

class MicroNoteUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[Dict[str, Any]] = None


class MicroNoteResponse(BaseModel):
    id: str
    chapter_id: str
    topic: Optional[str]
    card_type: str
    title: str
    content: Dict[str, Any]
    importance: str
    sort_order: int

    class Config:
        from_attributes = True


# --- Job schemas ---

class JobResponse(BaseModel):
    id: str
    preparation_id: Optional[str]
    chapter_id: Optional[str]
    stage: Optional[str]
    progress: float
    status: str
    error: Optional[str]
    created_at: datetime
    updated_at: Optional[datetime]

    class Config:
        from_attributes = True


# --- Export schemas ---

class ExportRequest(BaseModel):
    preparation_id: str
    chapter_ids: Optional[List[str]] = None
    export_type: str = "qa"  # qa, questions_only, answers_only, micro_notes, all
    cards_per_page: int = 9
    include_chapter_header: bool = True
    include_page_numbers: bool = True


# --- Generation config ---

class GenerateRequest(BaseModel):
    generate_micro_notes: bool = True

