"""LangGraph-based AI workflow for ExamSprint."""
import json
import logging
import uuid
from typing import TypedDict, Optional, List, Dict, Any, Callable

logger = logging.getLogger(__name__)


class ChapterState(TypedDict):
    # IDs
    chapter_id: str
    preparation_id: str
    job_id: str
    
    # Configuration
    chapter_name: str
    chapter_description: str
    question_count: int
    marks_distribution: Dict[str, int]
    difficulty_mix: Dict[str, int]
    answer_depth: str
    overall_instructions: str
    
    # Source content
    source_texts: List[Dict[str, Any]]  # [{text, source_category, filename, page_count}]
    pyq_text: str
    teacher_text: str
    
    # Analysis results
    topic_map: Optional[Dict]
    question_plan: Optional[Dict]
    questions: Optional[List[Dict]]
    micro_notes: Optional[List[Dict]]
    validation_report: Optional[Dict]
    
    # Job tracking
    stage: str
    progress: float
    status: str
    error: Optional[str]
    retry_count: int
    
    # Settings
    generate_micro_notes: bool


def build_chapter_graph(progress_callback: Optional[Callable] = None):
    """Build the LangGraph workflow for chapter processing."""
    try:
        from langgraph.graph import StateGraph, END
    except ImportError:
        logger.warning("LangGraph not installed, using sequential pipeline")
        return None

    from app.ai.groq_client import groq_client
    from app.ai.prompts.prompts import (
        CHAPTER_ANALYZER_SYSTEM, CHAPTER_ANALYZER_HUMAN,
        QUESTION_PLANNER_SYSTEM, QUESTION_PLANNER_HUMAN,
        QA_GENERATOR_SYSTEM, QA_GENERATOR_HUMAN,
        MICRO_NOTE_SYSTEM, MICRO_NOTE_HUMAN,
        PROMPT_VERSION
    )
    from app.ai.validators.validators import validate_question_set, validate_micro_notes
    from app.services.extraction.extractor import truncate_for_llm

    def emit(state: ChapterState, stage: str, message: str, progress: float):
        state["stage"] = stage
        state["progress"] = progress
        if progress_callback:
            progress_callback({
                "job_id": state["job_id"],
                "chapter_id": state["chapter_id"],
                "stage": stage,
                "message": message,
                "progress": progress,
                "status": "running"
            })
        logger.info(f"[{state['chapter_id']}] {stage}: {message} ({progress:.0%})")

    def validate_inputs_node(state: ChapterState) -> ChapterState:
        emit(state, "validate_inputs", "Validating inputs...", 0.05)
        if not state.get("chapter_name"):
            state["error"] = "Chapter name is required"
            state["status"] = "failed"
        has_content = bool(state.get("chapter_description") or state.get("source_texts"))
        if not has_content:
            state["error"] = "Chapter requires at least a description or uploaded files"
            state["status"] = "failed"
        return state

    def extract_documents_node(state: ChapterState) -> ChapterState:
        emit(state, "extract_documents", "Processing source documents...", 0.10)
        # Text extraction already done before the graph; sources are pre-extracted
        return state

    def normalize_sources_node(state: ChapterState) -> ChapterState:
        emit(state, "normalize_sources", "Normalizing source content...", 0.15)
        normalized = []
        for src in state.get("source_texts", []):
            text = src.get("text", "")
            truncated = truncate_for_llm(text, max_chars=8000)
            normalized.append({**src, "text": truncated})
        state["source_texts"] = normalized
        return state

    def chapter_analyzer_node(state: ChapterState) -> ChapterState:
        emit(state, "chapter_analysis", "Analyzing chapter and building topic map...", 0.25)
        
        source_content = "\n\n---\n\n".join(
            f"[{s.get('source_category','source').upper()} - {s.get('filename','')}]\n{s.get('text','')}"
            for s in state.get("source_texts", [])
            if s.get("source_category") not in ("pyqs", "teacher")
        )
        source_metadata = json.dumps([
            {"filename": s.get("filename"), "category": s.get("source_category"), "pages": s.get("page_count")}
            for s in state.get("source_texts", [])
        ])
        
        human = CHAPTER_ANALYZER_HUMAN.format(
            chapter_name=state["chapter_name"],
            chapter_description=state.get("chapter_description") or "(no description provided)",
            source_content=source_content or "(no source files provided)",
            source_metadata=source_metadata,
            pyq_content=state.get("pyq_text") or "(none)",
            teacher_content=state.get("teacher_text") or "(none)",
            chapter_id=state["chapter_id"]
        )
        
        try:
            result = groq_client.chat_json(CHAPTER_ANALYZER_SYSTEM, human, temperature=0.2)
            result["chapter_id"] = state["chapter_id"]
            state["topic_map"] = result
        except Exception as e:
            logger.error(f"Chapter analysis error: {e}")
            state["topic_map"] = _fallback_topic_map(state)
        return state

    def question_planner_node(state: ChapterState) -> ChapterState:
        emit(state, "question_planning", "Planning question coverage...", 0.40)
        
        md = state.get("marks_distribution", {"1-2": 3, "3-5": 4, "5-7": 3})
        topic_map_str = json.dumps(state.get("topic_map", {}).get("topics", []), indent=2)
        source_summary = "; ".join(s.get("filename", "") for s in state.get("source_texts", []))
        
        system = QUESTION_PLANNER_SYSTEM.format(
            total_questions=state["question_count"],
            marks_distribution=json.dumps(md)
        )
        human = QUESTION_PLANNER_HUMAN.format(
            chapter_name=state["chapter_name"],
            chapter_id=state["chapter_id"],
            total_questions=state["question_count"],
            marks_distribution=json.dumps(md),
            difficulty_mix=json.dumps(state.get("difficulty_mix", {})),
            answer_depth=state.get("answer_depth", "balanced"),
            topic_map=topic_map_str,
            source_summary=source_summary or "Chapter description"
        )
        
        try:
            result = groq_client.chat_json(system, human, temperature=0.2)
            result["chapter_id"] = state["chapter_id"]
            # Adjust to requested count if needed
            items = result.get("items", [])
            result["total_questions"] = len(items)
            state["question_plan"] = result
        except Exception as e:
            logger.error(f"Question planning error: {e}")
            state["question_plan"] = _fallback_question_plan(state)
        return state

    def question_generator_node(state: ChapterState) -> ChapterState:
        emit(state, "question_generation", f"Generating {state['question_count']} questions and answers...", 0.60)
        
        source_content = "\n\n---\n\n".join(
            f"[{s.get('source_category','source').upper()}]\n{s.get('text','')}"
            for s in state.get("source_texts", [])
        )
        topic_map_summary = json.dumps(
            [{"topic": t.get("topic"), "importance": t.get("importance"), "subtopics": t.get("subtopics",[])}
             for t in state.get("topic_map", {}).get("topics", [])],
            indent=2
        )
        
        human = QA_GENERATOR_HUMAN.format(
            chapter_name=state["chapter_name"],
            chapter_id=state["chapter_id"],
            question_plan=json.dumps(state.get("question_plan", {}).get("items", []), indent=2),
            source_content=source_content[:10000] or "(no source files)",
            topic_map_summary=topic_map_summary
        )
        
        try:
            result = groq_client.chat_json(QA_GENERATOR_SYSTEM, human, temperature=0.4)
            result["chapter_id"] = state["chapter_id"]
            state["questions"] = result.get("questions", [])
        except Exception as e:
            logger.error(f"QA generation error: {e}")
            state["questions"] = _fallback_questions(state)
        return state

    def question_validator_node(state: ChapterState) -> ChapterState:
        emit(state, "validation", "Validating generated questions...", 0.75)
        
        report = validate_question_set(
            questions=state.get("questions", []),
            expected_count=state["question_count"],
            chapter_id=state["chapter_id"],
            marks_distribution=state.get("marks_distribution", {})
        )
        state["validation_report"] = report.model_dump()
        
        if not report.passed and state["retry_count"] < 1:
            # Bounded repair: regenerate only if severely off
            if report.total_questions < state["question_count"] - 2:
                state["retry_count"] += 1
                return question_generator_node(state)
        return state

    def micro_note_generator_node(state: ChapterState) -> ChapterState:
        if not state.get("generate_micro_notes", True):
            return state
        
        emit(state, "micro_note_generation", "Generating revision cards...", 0.85)
        
        topic_map = json.dumps(
            [{"topic": t.get("topic"), "subtopics": t.get("subtopics",[])}
             for t in state.get("topic_map", {}).get("topics", [])],
            indent=2
        )
        qa_summary = json.dumps(
            [{"topic": q.get("topic"), "question": q.get("question_text"), "answer_points": q.get("answer_points",[])}
             for q in (state.get("questions") or [])[:8]],
            indent=2
        )
        source_highlights = "; ".join(
            s.get("filename", "") for s in state.get("source_texts", [])
        )
        
        card_count = max(6, min(15, len(state.get("topic_map", {}).get("topics", [])) * 2))
        
        human = MICRO_NOTE_HUMAN.format(
            chapter_name=state["chapter_name"],
            chapter_id=state["chapter_id"],
            card_count=card_count,
            topic_map=topic_map,
            qa_summary=qa_summary,
            source_highlights=source_highlights or "Chapter description",
            min_cards=max(4, card_count - 2),
            max_cards=card_count + 4
        )
        
        try:
            result = groq_client.chat_json(MICRO_NOTE_SYSTEM, human, temperature=0.3)
            state["micro_notes"] = result.get("cards", [])
        except Exception as e:
            logger.error(f"Micro note error: {e}")
            state["micro_notes"] = []
        return state

    def persist_results_node(state: ChapterState) -> ChapterState:
        emit(state, "persisting", "Saving results...", 0.95)
        state["status"] = "complete"
        return state

    def complete_node(state: ChapterState) -> ChapterState:
        emit(state, "complete", "Chapter processing complete!", 1.0)
        state["status"] = "complete"
        return state

    def should_continue(state: ChapterState) -> str:
        if state.get("status") == "failed":
            return "complete"
        return "continue"

    # Build graph
    graph = StateGraph(ChapterState)
    graph.add_node("validate_inputs", validate_inputs_node)
    graph.add_node("extract_documents", extract_documents_node)
    graph.add_node("normalize_sources", normalize_sources_node)
    graph.add_node("chapter_analyzer", chapter_analyzer_node)
    graph.add_node("question_planner", question_planner_node)
    graph.add_node("question_generator", question_generator_node)
    graph.add_node("question_validator", question_validator_node)
    graph.add_node("micro_note_generator", micro_note_generator_node)
    graph.add_node("persist_results", persist_results_node)
    graph.add_node("complete", complete_node)

    graph.set_entry_point("validate_inputs")
    graph.add_conditional_edges("validate_inputs", should_continue, {"continue": "extract_documents", "complete": "complete"})
    graph.add_edge("extract_documents", "normalize_sources")
    graph.add_edge("normalize_sources", "chapter_analyzer")
    graph.add_edge("chapter_analyzer", "question_planner")
    graph.add_edge("question_planner", "question_generator")
    graph.add_edge("question_generator", "question_validator")
    graph.add_edge("question_validator", "micro_note_generator")
    graph.add_edge("micro_note_generator", "persist_results")
    graph.add_edge("persist_results", "complete")
    graph.add_edge("complete", END)

    return graph.compile()


def _fallback_topic_map(state: ChapterState) -> Dict:
    """Fallback topic map when LLM fails."""
    return {
        "chapter_id": state["chapter_id"],
        "topics": [
            {"topic": f"Topic from {state['chapter_name']}", "subtopics": [], "summary": "Auto-generated topic",
             "importance": "medium", "is_pyq_derived": False, "is_teacher_priority": False,
             "evidence_references": [], "suitable_for_short": True, "suitable_for_long": True}
        ],
        "gaps": [], "pyq_topics": [], "coverage_estimate": 0.5, "notes": "Fallback topic map"
    }


def _fallback_question_plan(state: ChapterState) -> Dict:
    """Fallback question plan."""
    md = state.get("marks_distribution", {"1-2": 3, "3-5": 4, "5-7": 3})
    items = []
    i = 1
    for band, count in md.items():
        marks = int(band.split("-")[0]) + 1 if "-" in band else int(band)
        for _ in range(count):
            items.append({
                "plan_id": f"plan-{i:03d}",
                "topic": state["chapter_name"],
                "subtopic": None,
                "question_type": "Explain",
                "marks": marks,
                "difficulty": "medium",
                "answer_depth": "balanced",
                "source_basis": "ai-inferred"
            })
            i += 1
    return {"chapter_id": state["chapter_id"], "total_questions": len(items), "items": items}


def _fallback_questions(state: ChapterState) -> List[Dict]:
    """Fallback questions when generation fails."""
    plan = state.get("question_plan", {}).get("items", [])
    questions = []
    for item in plan:
        marks = item.get("marks", 2)
        questions.append({
            "plan_id": item.get("plan_id", ""),
            "topic": item.get("topic", state["chapter_name"]),
            "question_text": f"{item.get('question_type', 'Explain')} the concept of {item.get('topic', 'this topic')} ({marks} marks)",
            "marks": marks,
            "difficulty": item.get("difficulty", "medium"),
            "question_type": item.get("question_type", "Explain"),
            "answer_text": f"[Fallback answer] This is a {marks}-mark answer placeholder. Configure GROQ_API_KEY for real AI-generated answers.",
            "answer_points": ["Key point 1", "Key point 2"],
            "formula_example": None,
            "diagram_description": None,
            "source_references": [],
            "confidence": 0.3,
            "origin_type": "ai-inferred"
        })
    return questions


async def run_chapter_pipeline(
    state: ChapterState,
    progress_callback: Optional[Callable] = None
) -> ChapterState:
    """Run the chapter processing pipeline."""
    try:
        graph = build_chapter_graph(progress_callback)
        if graph is None:
            # Sequential fallback
            return _run_sequential(state, progress_callback)
        
        result = graph.invoke(state)
        return result
    except Exception as e:
        logger.error(f"Pipeline error: {e}")
        state["status"] = "failed"
        state["error"] = str(e)
        return state


def _run_sequential(state: ChapterState, progress_callback) -> ChapterState:
    """Sequential fallback when LangGraph unavailable."""
    from app.ai.groq_client import groq_client
    from app.ai.prompts.prompts import (
        CHAPTER_ANALYZER_SYSTEM, CHAPTER_ANALYZER_HUMAN,
        QUESTION_PLANNER_SYSTEM, QUESTION_PLANNER_HUMAN,
        QA_GENERATOR_SYSTEM, QA_GENERATOR_HUMAN,
        MICRO_NOTE_SYSTEM, MICRO_NOTE_HUMAN
    )
    from app.services.extraction.extractor import truncate_for_llm
    
    def emit(stage, msg, pct):
        state["stage"] = stage
        state["progress"] = pct
        if progress_callback:
            progress_callback({"job_id": state["job_id"], "chapter_id": state["chapter_id"],
                              "stage": stage, "message": msg, "progress": pct, "status": "running"})

    emit("validate_inputs", "Validating...", 0.05)
    if not state.get("chapter_name"):
        state["status"] = "failed"; state["error"] = "No chapter name"; return state

    emit("chapter_analysis", "Analyzing chapter...", 0.25)
    source_content = "\n\n".join(s.get("text","")[:6000] for s in state.get("source_texts",[]))
    try:
        human = CHAPTER_ANALYZER_HUMAN.format(
            chapter_name=state["chapter_name"], chapter_id=state["chapter_id"],
            chapter_description=state.get("chapter_description",""),
            source_content=source_content or "(none)", source_metadata="{}",
            pyq_content=state.get("pyq_text","(none)"), teacher_content=state.get("teacher_text","(none)")
        )
        state["topic_map"] = groq_client.chat_json(CHAPTER_ANALYZER_SYSTEM, human, 0.2)
        state["topic_map"]["chapter_id"] = state["chapter_id"]
    except Exception as e:
        state["topic_map"] = _fallback_topic_map(state)

    emit("question_planning", "Planning questions...", 0.40)
    md = state.get("marks_distribution", {"1-2":3,"3-5":4,"5-7":3})
    try:
        system = QUESTION_PLANNER_SYSTEM.format(total_questions=state["question_count"], marks_distribution=json.dumps(md))
        human = QUESTION_PLANNER_HUMAN.format(
            chapter_name=state["chapter_name"], chapter_id=state["chapter_id"],
            total_questions=state["question_count"], marks_distribution=json.dumps(md),
            difficulty_mix=json.dumps(state.get("difficulty_mix",{})),
            answer_depth=state.get("answer_depth","balanced"),
            topic_map=json.dumps(state["topic_map"].get("topics",[]),indent=2),
            source_summary="Chapter materials"
        )
        state["question_plan"] = groq_client.chat_json(system, human, 0.2)
    except Exception as e:
        state["question_plan"] = _fallback_question_plan(state)

    emit("question_generation", "Generating Q&A...", 0.60)
    try:
        human = QA_GENERATOR_HUMAN.format(
            chapter_name=state["chapter_name"], chapter_id=state["chapter_id"],
            question_plan=json.dumps(state["question_plan"].get("items",[]),indent=2),
            source_content=source_content[:8000] or "(none)",
            topic_map_summary=json.dumps([t.get("topic") for t in state["topic_map"].get("topics",[])])
        )
        result = groq_client.chat_json(QA_GENERATOR_SYSTEM, human, 0.4)
        state["questions"] = result.get("questions", [])
    except Exception as e:
        state["questions"] = _fallback_questions(state)

    emit("micro_note_generation", "Generating revision cards...", 0.85)
    if state.get("generate_micro_notes", True):
        try:
            human = MICRO_NOTE_HUMAN.format(
                chapter_name=state["chapter_name"], chapter_id=state["chapter_id"],
                card_count=9, topic_map=json.dumps(state["topic_map"].get("topics",[]),indent=2),
                qa_summary=json.dumps([q.get("question_text") for q in state.get("questions",[])[:6]]),
                source_highlights="Chapter materials", min_cards=6, max_cards=12
            )
            result = groq_client.chat_json(MICRO_NOTE_SYSTEM, human, 0.3)
            state["micro_notes"] = result.get("cards", [])
        except Exception as e:
            state["micro_notes"] = []

    state["status"] = "complete"
    state["progress"] = 1.0
    if progress_callback:
        progress_callback({"job_id": state["job_id"], "chapter_id": state["chapter_id"],
                          "stage": "complete", "message": "Complete!", "progress": 1.0, "status": "complete"})
    return state

