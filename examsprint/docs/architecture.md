# ExamSprint Architecture

## Overview
ExamSprint is a full-stack AI-powered engineering exam preparation platform built with a clean separation between:
- **Frontend**: Vanilla HTML5, CSS3 (design tokens + responsive + print CSS), ES Module JavaScript SPA (`frontend/`).
- **Backend**: FastAPI REST API + SSE streaming (`backend/app/api/`).
- **AI Orchestration**: Controlled LangGraph state-machine pipeline (`backend/app/ai/graphs/chapter_graph.py`) with Groq API (`backend/app/ai/groq_client.py`) and a built-in Mock Mode fallback.
- **Document Processing**: PyMuPDF (PDF), python-pptx (PPTX), python-docx (DOCX), and plain text extraction (`backend/app/services/extraction/extractor.py`) preserving page/slide boundaries.
- **Persistence**: PostgreSQL (with SQLAlchemy ORM + Alembic migrations; SQLite-compatible for local/CI tests).
- **Export**: HTML/CSS A4 print templates rendered via Playwright/WeasyPrint with browser-printable HTML fallback and ZIP bundle support.

## AI Workflow (LangGraph)
```
validate_inputs -> extract_documents -> normalize_sources -> chapter_analyzer
  -> question_planner -> question_generator -> question_validator (bounded 1-retry repair)
  -> micro_note_generator -> persist_results -> complete
```
All AI outputs are validated against Pydantic schemas (`backend/app/ai/schemas/ai_schemas.py`) and programmatic validators (`backend/app/ai/validators/validators.py`).

