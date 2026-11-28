"""AI generation endpoints with SSE progress streaming."""
import uuid
import json
import asyncio
import logging
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import AsyncGenerator

from app.database.db import get_db, SessionLocal
from app.models.chapter import Chapter
from app.models.preparation import Preparation
from app.models.document import Document
from app.models.topic_map import TopicMap
from app.models.question import Question
from app.models.micro_note import MicroNote
from app.models.job import GenerationJob
from app.schemas.api_schemas import GenerateRequest
from app.ai.graphs.chapter_graph import run_chapter_pipeline, ChapterState
from app.config import settings

logger = logging.getLogger(__name__)
router = APIRouter(tags=["generation"])

# In-memory job event store
_job_events: dict = {}
_job_status: dict = {}


def get_job_events(job_id: str):
    if job_id not in _job_events:
        _job_events[job_id] = []
    return _job_events[job_id]


async def generate_sse(job_id: str) -> AsyncGenerator[str, None]:
    """Stream SSE events for a job."""
    max_wait = 300  # 5 minutes
    waited = 0
    last_sent = 0
    
    while waited < max_wait:
        events = get_job_events(job_id)
        for i in range(last_sent, len(events)):
            yield f"data: {json.dumps(events[i])}\n\n"
            last_sent = i + 1
        
        status = _job_status.get(job_id, "pending")
        if status in ("complete", "failed"):
            yield f"data: {json.dumps({'job_id': job_id, 'status': status, 'stage': 'done'})}\n\n"
            break
        
        await asyncio.sleep(0.5)
        waited += 0.5
    
    yield f"data: {json.dumps({'job_id': job_id, 'status': 'stream_end'})}\n\n"


@router.get("/jobs/{job_id}/events")
async def job_events_sse(job_id: str):
    return StreamingResponse(generate_sse(job_id), media_type="text/event-stream",
                            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.get("/jobs/{job_id}")
def get_job_status(job_id: str, db: Session = Depends(get_db)):
    job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
    if not job:
        status = _job_status.get(job_id, "not_found")
        return {"id": job_id, "status": status, "events": get_job_events(job_id)}
    return {
        "id": job.id,
        "chapter_id": job.chapter_id,
        "preparation_id": job.preparation_id,
        "stage": job.stage,
        "progress": job.progress,
        "status": job.status,
        "error": job.error,
        "events": get_job_events(job_id)
    }


def _build_state_from_chapter(chapter: Chapter, documents: list, job_id: str, db=None) -> ChapterState:
    """Build ChapterState from DB chapter and documents."""
    source_texts = []
    pyq_text = ""
    teacher_text = ""
    
    for doc in documents:
        if doc.extraction_status == "success" and doc.extracted_text:
            if doc.source_category in ("pyqs", "pyq"):
                pyq_text += f"\n[{doc.original_filename}]\n{doc.extracted_text}\n"
            elif doc.source_category == "teacher":
                teacher_text += f"\n[{doc.original_filename}]\n{doc.extracted_text}\n"
            else:
                source_texts.append({
                    "text": doc.extracted_text,
                    "source_category": doc.source_category,
                    "filename": doc.original_filename,
                    "page_count": doc.page_count or 0
                })
    
    # Query prep separately — avoid DetachedInstanceError with lazy relationships
    overall_instructions = ""
    try:
        if db is not None:
            prep = db.query(Preparation).filter(Preparation.id == chapter.preparation_id).first()
            if prep:
                overall_instructions = prep.overall_instructions or ""
    except Exception as e:
        logger.warning(f"Could not load preparation instructions: {e}")
    
    return ChapterState(
        chapter_id=chapter.id,
        preparation_id=chapter.preparation_id,
        job_id=job_id,
        chapter_name=chapter.name,
        chapter_description=chapter.description or "",
        question_count=chapter.question_count,
        marks_distribution=chapter.marks_distribution or {"1-2": 3, "3-5": 4, "5-7": 3},
        difficulty_mix=chapter.difficulty_mix or {"easy": 30, "medium": 50, "hard": 20},
        answer_depth=chapter.answer_depth or "balanced",
        overall_instructions=overall_instructions,
        source_texts=source_texts,
        pyq_text=pyq_text,
        teacher_text=teacher_text,
        topic_map=None,
        question_plan=None,
        questions=None,
        micro_notes=None,
        validation_report=None,
        stage="pending",
        progress=0.0,
        status="pending",
        error=None,
        retry_count=0,
        generate_micro_notes=True
    )


def _persist_results(chapter_id: str, state: ChapterState, db: Session):
    """Persist AI results to database."""
    # Clear old results
    db.query(TopicMap).filter(TopicMap.chapter_id == chapter_id).delete()
    db.query(Question).filter(Question.chapter_id == chapter_id).delete()
    db.query(MicroNote).filter(MicroNote.chapter_id == chapter_id).delete()
    
    # Save topic map
    topic_id_map = {}
    for topic_data in state.get("topic_map", {}).get("topics", []):
        tm = TopicMap(
            id=str(uuid.uuid4()),
            chapter_id=chapter_id,
            topic=topic_data.get("topic", "")[:500],
            subtopics=topic_data.get("subtopics", []),
            summary=topic_data.get("summary"),
            importance=topic_data.get("importance", "medium"),
            evidence_references=topic_data.get("evidence_references", []),
            is_explicit=topic_data.get("is_explicit", False),
            is_pyq_derived=topic_data.get("is_pyq_derived", False),
            is_teacher_priority=topic_data.get("is_teacher_priority", False)
        )
        db.add(tm)
        topic_id_map[topic_data.get("topic", "")] = tm.id
    
    # Save questions
    for q in state.get("questions", []):
        question = Question(
            id=str(uuid.uuid4()),
            chapter_id=chapter_id,
            topic_id=topic_id_map.get(q.get("topic", "")),
            topic_name=q.get("topic", "")[:500],
            question_text=q.get("question_text", ""),
            marks=q.get("marks", 2),
            difficulty=q.get("difficulty", "medium"),
            question_type=q.get("question_type"),
            answer_text=q.get("answer_text", ""),
            answer_points=q.get("answer_points", []),
            formula_example=q.get("formula_example"),
            diagram_description=q.get("diagram_description"),
            source_references=q.get("source_references", []),
            origin_type=q.get("origin_type", "ai-inferred"),
            confidence=q.get("confidence", 0.8),
            validation_status="validated" if state.get("validation_report", {}).get("passed") else "flagged"
        )
        db.add(question)
    
    # Save micro notes
    for i, card in enumerate(state.get("micro_notes", [])):
        note = MicroNote(
            id=str(uuid.uuid4()),
            chapter_id=chapter_id,
            topic=card.get("topic", "")[:500] if card.get("topic") else None,
            card_type=card.get("card_type", "concept"),
            title=card.get("title", "")[:500],
            content=card.get("content", {}),
            importance=card.get("importance", "medium"),
            source_references=card.get("source_references", []),
            sort_order=i
        )
        db.add(note)
    
    # Update chapter status
    chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if chapter:
        chapter.status = "complete" if state.get("status") == "complete" else "failed"
    
    db.commit()


async def _run_generation_task(job_id: str, chapter_id: str):
    """Background task for chapter generation."""
    db = SessionLocal()
    try:
        # Get chapter with eager loading
        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            _job_status[job_id] = "failed"
            return
        
        documents = db.query(Document).filter(Document.chapter_id == chapter_id).all()
        state = _build_state_from_chapter(chapter, documents, job_id, db=db)
        
        # Update job in DB
        job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
        if job:
            job.status = "running"
            db.commit()
        
        def progress_callback(event: dict):
            get_job_events(job_id).append(event)
            if job:
                job.stage = event.get("stage", "")
                job.progress = event.get("progress", 0)
                try:
                    db.commit()
                except Exception:
                    pass
        
        # Run pipeline
        result = await run_chapter_pipeline(state, progress_callback)
        
        # Persist results
        _persist_results(chapter_id, result, db)
        
        # Update job status
        job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
        if job:
            job.status = result.get("status", "complete")
            job.progress = 1.0
            job.error = result.get("error")
            db.commit()
        
        _job_status[job_id] = result.get("status", "complete")
        
    except Exception as e:
        logger.error(f"Generation task failed: {e}", exc_info=True)
        _job_status[job_id] = "failed"
        try:
            job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
            if job:
                job.status = "failed"
                job.error = str(e)
                db.commit()
        except Exception:
            pass
    finally:
        db.close()


@router.post("/chapters/{chapter_id}/generate")
def generate_chapter(
    chapter_id: str,
    data: GenerateRequest = None,
    background_tasks: BackgroundTasks = None,
    db: Session = Depends(get_db)
):
    chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter not found")
    
    # Check has content
    docs = db.query(Document).filter(Document.chapter_id == chapter_id).all()
    if not chapter.description and not docs:
        raise HTTPException(status_code=400, detail="Chapter needs a description or uploaded files before generation")
    
    job_id = str(uuid.uuid4())
    _job_events[job_id] = []
    _job_status[job_id] = "pending"
    
    # Create job record
    job = GenerationJob(
        id=job_id,
        preparation_id=chapter.preparation_id,
        chapter_id=chapter_id,
        status="pending",
        model_name=settings.GROQ_MODEL,
        prompt_version="v1.0"
    )
    db.add(job)
    db.commit()
    
    background_tasks.add_task(_run_generation_task, job_id, chapter_id)
    
    return {"job_id": job_id, "chapter_id": chapter_id, "status": "pending"}


@router.post("/preparations/{preparation_id}/generate-all")
def generate_all_chapters(
    preparation_id: str,
    data: GenerateRequest = None,
    background_tasks: BackgroundTasks = None,
    db: Session = Depends(get_db)
):
    prep = db.query(Preparation).filter(Preparation.id == preparation_id).first()
    if not prep:
        raise HTTPException(status_code=404, detail="Preparation not found")
    
    chapters = db.query(Chapter).filter(Chapter.preparation_id == preparation_id)\
                 .order_by(Chapter.chapter_number).all()
    
    if not chapters:
        raise HTTPException(status_code=400, detail="No chapters configured")
    
    jobs = []
    for chapter in chapters:
        docs = db.query(Document).filter(Document.chapter_id == chapter.id).all()
        if not chapter.description and not docs:
            continue  # Skip chapters with no content
        
        job_id = str(uuid.uuid4())
        _job_events[job_id] = []
        _job_status[job_id] = "pending"
        
        job = GenerationJob(
            id=job_id,
            preparation_id=preparation_id,
            chapter_id=chapter.id,
            status="pending",
            model_name=settings.GROQ_MODEL
        )
        db.add(job)
        jobs.append({"job_id": job_id, "chapter_id": chapter.id, "chapter_name": chapter.name})
        background_tasks.add_task(_run_generation_task, job_id, chapter.id)
    
    db.commit()
    return {"preparation_id": preparation_id, "jobs": jobs}


@router.get("/chapters/{chapter_id}/results")
def get_chapter_results(chapter_id: str, db: Session = Depends(get_db)):
    chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter not found")
    
    questions = db.query(Question).filter(Question.chapter_id == chapter_id).all()
    topics = db.query(TopicMap).filter(TopicMap.chapter_id == chapter_id).all()
    notes = db.query(MicroNote).filter(MicroNote.chapter_id == chapter_id).order_by(MicroNote.sort_order).all()
    
    return {
        "chapter_id": chapter_id,
        "chapter_name": chapter.name,
        "status": chapter.status,
        "questions": [
            {
                "id": q.id, "topic_name": q.topic_name, "question_text": q.question_text,
                "marks": q.marks, "difficulty": q.difficulty, "question_type": q.question_type,
                "answer_text": q.answer_text, "answer_points": q.answer_points,
                "formula_example": q.formula_example, "source_references": q.source_references,
                "origin_type": q.origin_type, "confidence": q.confidence,
                "validation_status": q.validation_status, "is_saved": q.is_saved, "is_edited": q.is_edited
            } for q in questions
        ],
        "topics": [
            {
                "id": t.id, "topic": t.topic, "subtopics": t.subtopics,
                "summary": t.summary, "importance": t.importance,
                "is_pyq_derived": t.is_pyq_derived, "is_teacher_priority": t.is_teacher_priority
            } for t in topics
        ],
        "micro_notes": [
            {
                "id": n.id, "topic": n.topic, "card_type": n.card_type, "title": n.title,
                "content": n.content, "importance": n.importance, "sort_order": n.sort_order
            } for n in notes
        ]
    }


@router.post("/chapters/{chapter_id}/analyze")
def analyze_chapter_endpoint(chapter_id: str, db: Session = Depends(get_db)):
    """Run chapter analysis only and return topic map."""
    from app.ai.groq_client import groq_client
    from app.ai.prompts.prompts import CHAPTER_ANALYZER_SYSTEM, CHAPTER_ANALYZER_HUMAN

    chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter not found")
    docs = db.query(Document).filter(Document.chapter_id == chapter_id).all()
    if not chapter.description and not docs:
        raise HTTPException(status_code=400, detail="Chapter needs a description or uploaded files")

    state = _build_state_from_chapter(chapter, docs, str(uuid.uuid4()), db=db)
    source_content = "\n\n---\n\n".join(
        f"[{s.get('source_category','source').upper()} - {s.get('filename','')}]\n{s.get('text','')}"
        for s in state.get("source_texts", [])
    )
    human = CHAPTER_ANALYZER_HUMAN.format(
        chapter_name=state["chapter_name"],
        chapter_description=state.get("chapter_description") or "(no description)",
        source_content=source_content[:8000] or "(no source files)",
        source_metadata="[]",
        pyq_content=state.get("pyq_text") or "(none)",
        teacher_content=state.get("teacher_text") or "(none)",
        chapter_id=chapter_id
    )
    result = groq_client.chat_json(CHAPTER_ANALYZER_SYSTEM, human, temperature=0.2)
    result["chapter_id"] = chapter_id

    db.query(TopicMap).filter(TopicMap.chapter_id == chapter_id).delete()
    for t in result.get("topics", []):
        db.add(TopicMap(
            id=str(uuid.uuid4()), chapter_id=chapter_id,
            topic=t.get("topic", "")[:500], subtopics=t.get("subtopics", []),
            summary=t.get("summary"), importance=t.get("importance", "medium"),
            evidence_references=t.get("evidence_references", []),
            is_explicit=t.get("is_explicit", False),
            is_pyq_derived=t.get("is_pyq_derived", False),
            is_teacher_priority=t.get("is_teacher_priority", False)
        ))
    db.commit()
    return result


@router.post("/chapters/{chapter_id}/plan")
def plan_chapter_questions(chapter_id: str, db: Session = Depends(get_db)):
    """Create a question plan for a chapter based on its topic map."""
    from app.ai.groq_client import groq_client
    from app.ai.prompts.prompts import QUESTION_PLANNER_SYSTEM, QUESTION_PLANNER_HUMAN

    chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter not found")
    topics = db.query(TopicMap).filter(TopicMap.chapter_id == chapter_id).all()
    if not topics:
        raise HTTPException(status_code=400, detail="Analyze chapter first to build topic map")

    md = chapter.marks_distribution or {"1-2": 3, "3-5": 4, "5-7": 3}
    system = QUESTION_PLANNER_SYSTEM.format(total_questions=chapter.question_count, marks_distribution=json.dumps(md))
    human = QUESTION_PLANNER_HUMAN.format(
        chapter_name=chapter.name, chapter_id=chapter_id,
        total_questions=chapter.question_count, marks_distribution=json.dumps(md),
        difficulty_mix=json.dumps(chapter.difficulty_mix or {}),
        answer_depth=chapter.answer_depth or "balanced",
        topic_map=json.dumps([{"topic": t.topic, "subtopics": t.subtopics, "importance": t.importance} for t in topics], indent=2),
        source_summary="Chapter materials"
    )
    result = groq_client.chat_json(system, human, temperature=0.2)
    result["chapter_id"] = chapter_id
    return result


@router.post("/chapters/{chapter_id}/micro-notes/generate")
def generate_micro_notes_endpoint(chapter_id: str, db: Session = Depends(get_db)):
    """Generate micro-notes for a chapter."""
    from app.ai.groq_client import groq_client
    from app.ai.prompts.prompts import MICRO_NOTE_SYSTEM, MICRO_NOTE_HUMAN

    chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter not found")
    topics = db.query(TopicMap).filter(TopicMap.chapter_id == chapter_id).all()
    questions = db.query(Question).filter(Question.chapter_id == chapter_id).all()

    card_count = max(6, min(15, len(topics) * 2 or 6))
    human = MICRO_NOTE_HUMAN.format(
        chapter_name=chapter.name, chapter_id=chapter_id, card_count=card_count,
        topic_map=json.dumps([{"topic": t.topic, "subtopics": t.subtopics} for t in topics], indent=2),
        qa_summary=json.dumps([{"topic": q.topic_name, "question": q.question_text} for q in questions[:8]], indent=2),
        source_highlights=chapter.description or "Chapter materials",
        min_cards=max(4, card_count - 2), max_cards=card_count + 4
    )
    result = groq_client.chat_json(MICRO_NOTE_SYSTEM, human, temperature=0.3)
    cards = result.get("cards", [])

    db.query(MicroNote).filter(MicroNote.chapter_id == chapter_id).delete()
    saved = []
    for i, card in enumerate(cards):
        note = MicroNote(
            id=str(uuid.uuid4()), chapter_id=chapter_id,
            topic=card.get("topic", "")[:500] if card.get("topic") else None,
            card_type=card.get("card_type", "concept"),
            title=card.get("title", "")[:500],
            content=card.get("content", {}),
            importance=card.get("importance", "medium"),
            source_references=card.get("source_references", []),
            sort_order=i
        )
        db.add(note)
        saved.append(note)
    db.commit()
    return {"chapter_id": chapter_id, "count": len(saved), "cards": [{"id": n.id, "title": n.title, "card_type": n.card_type} for n in saved]}

