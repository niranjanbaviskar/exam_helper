"""AI structured output schemas (Pydantic)."""
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any


class SubTopic(BaseModel):
    name: str
    summary: Optional[str] = None


class TopicEntry(BaseModel):
    topic: str
    subtopics: List[str] = []
    summary: str
    importance: str = "medium"  # low, medium, high, critical
    is_pyq_derived: bool = False
    is_teacher_priority: bool = False
    evidence_references: List[str] = []
    suitable_for_short: bool = True
    suitable_for_long: bool = True


class ChapterAnalysis(BaseModel):
    chapter_id: str
    topics: List[TopicEntry]
    gaps: List[str] = []
    pyq_topics: List[str] = []
    coverage_estimate: float = Field(default=0.7, ge=0.0, le=1.0)
    notes: Optional[str] = None


class QuestionPlanItem(BaseModel):
    plan_id: str
    topic: str
    subtopic: Optional[str] = None
    question_type: str  # Define, Explain, Compare, Derive, Describe, etc.
    marks: int
    difficulty: str = "medium"
    answer_depth: str = "balanced"
    source_basis: str = "source-based"


class QuestionPlan(BaseModel):
    chapter_id: str
    total_questions: int
    items: List[QuestionPlanItem]


class AnswerPoints(BaseModel):
    point: str


class GeneratedQuestion(BaseModel):
    plan_id: str
    topic: str
    question_text: str
    marks: int
    difficulty: str
    question_type: str
    answer_text: str
    answer_points: List[str] = []
    formula_example: Optional[str] = None
    diagram_description: Optional[str] = None
    source_references: List[str] = []
    confidence: float = 0.8
    origin_type: str = "ai-inferred"


class GeneratedQASet(BaseModel):
    chapter_id: str
    questions: List[GeneratedQuestion]


class MicroCardContent(BaseModel):
    sections: Optional[List[Dict[str, Any]]] = None
    formula: Optional[str] = None
    memory_tip: Optional[str] = None
    bullets: Optional[List[str]] = None
    steps: Optional[List[str]] = None
    definition: Optional[str] = None
    example: Optional[str] = None


class MicroCard(BaseModel):
    card_id: str
    chapter_id: str
    topic: str
    card_type: str  # definition, formula, comparison, concept, steps, key_points, exam_qa
    title: str
    content: MicroCardContent
    importance: str = "medium"
    source_references: List[str] = []


class MicroNoteSet(BaseModel):
    chapter_id: str
    cards: List[MicroCard]


class ValidationReport(BaseModel):
    chapter_id: str
    total_questions: int
    expected_questions: int
    duplicates_found: int
    invalid_marks: int
    low_confidence: int
    missing_topics: List[str] = []
    flags: List[str] = []
    passed: bool

