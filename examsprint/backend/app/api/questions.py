"""Questions CRUD API."""
import uuid
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.question import Question
from app.schemas.api_schemas import QuestionUpdate, QuestionResponse
from typing import List

router = APIRouter(tags=["questions"])


@router.get("/preparations/{preparation_id}/questions")
def get_preparation_questions(
    preparation_id: str,
    chapter_id: str = None,
    marks: int = None,
    difficulty: str = None,
    db: Session = Depends(get_db)
):
    from app.models.chapter import Chapter
    chapters = db.query(Chapter).filter(Chapter.preparation_id == preparation_id).all()
    chapter_ids = [c.id for c in chapters]
    
    query = db.query(Question).filter(Question.chapter_id.in_(chapter_ids))
    if chapter_id:
        query = query.filter(Question.chapter_id == chapter_id)
    if marks:
        query = query.filter(Question.marks == marks)
    if difficulty:
        query = query.filter(Question.difficulty == difficulty)
    
    return query.order_by(Question.chapter_id, Question.marks).all()


@router.patch("/questions/{question_id}")
def update_question(question_id: str, data: QuestionUpdate, db: Session = Depends(get_db)):
    q = db.query(Question).filter(Question.id == question_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(q, field, value)
    q.is_edited = True
    db.commit()
    db.refresh(q)
    return q


@router.delete("/questions/{question_id}")
def delete_question(question_id: str, db: Session = Depends(get_db)):
    q = db.query(Question).filter(Question.id == question_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    db.delete(q)
    db.commit()
    return {"deleted": True}


@router.post("/questions/{question_id}/regenerate")
async def regenerate_question(question_id: str, db: Session = Depends(get_db)):
    """Regenerate a single question."""
    q = db.query(Question).filter(Question.id == question_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    
    from app.models.document import Document
    from app.models.topic_map import TopicMap
    from app.ai.groq_client import groq_client
    from app.ai.prompts.prompts import QA_GENERATOR_SYSTEM, QA_GENERATOR_HUMAN
    import json
    
    docs = db.query(Document).filter(Document.chapter_id == q.chapter_id,
                                      Document.extraction_status == "success").all()
    source_content = "\n\n".join(d.extracted_text[:3000] for d in docs if d.extracted_text)
    topics = db.query(TopicMap).filter(TopicMap.chapter_id == q.chapter_id).all()
    topic_summary = json.dumps([t.topic for t in topics])
    
    plan = [{
        "plan_id": "regen-001",
        "topic": q.topic_name or "Chapter topic",
        "question_type": q.question_type or "Explain",
        "marks": q.marks,
        "difficulty": q.difficulty,
        "answer_depth": "balanced",
        "source_basis": "source-based"
    }]
    
    from app.models.chapter import Chapter as _Chapter
    chapter = db.query(_Chapter).filter(_Chapter.id == q.chapter_id).first()
    human = QA_GENERATOR_HUMAN.format(
        chapter_name=chapter.name if chapter else "Chapter",
        chapter_id=q.chapter_id,
        question_plan=json.dumps(plan, indent=2),
        source_content=source_content[:6000] or "(no sources)",
        topic_map_summary=topic_summary
    )
    
    try:
        result = groq_client.chat_json(QA_GENERATOR_SYSTEM, human, temperature=0.5)
        new_qs = result.get("questions", [])
        if new_qs:
            nq = new_qs[0]
            q.question_text = nq.get("question_text", q.question_text)
            q.answer_text = nq.get("answer_text", q.answer_text)
            q.answer_points = nq.get("answer_points", q.answer_points)
            q.formula_example = nq.get("formula_example", q.formula_example)
            q.confidence = nq.get("confidence", q.confidence)
            q.is_edited = True
            db.commit()
            db.refresh(q)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Regeneration failed: {str(e)}")
    
    return q

