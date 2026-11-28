# ExamSprint — Complete Product, Architecture & Technical Report

**Version:** 1.0.0  
**Target Audience:** Engineering students, educators, and reviewers  
**Purpose:** Comprehensive documentation covering what ExamSprint does, its user & AI workflows, system architecture, tech stack, database schema, API endpoints, and setup/run instructions.

---

## 1. Product Overview

### What is ExamSprint?
**ExamSprint** is an AI-powered exam preparation platform built specifically for engineering students who face massive syllabi and tight exam timelines. Instead of manually reading hundreds of pages of unorganized PDFs, lecture slides, and notes, students upload their study materials chapter-by-chapter and let an orchestrated AI pipeline transform them into:

1. **Topic Coverage Maps** — Structured breakdown of topics, subtopics, importance levels (`critical`, `high`, `medium`, `low`), PYQ (Previous Year Question) signals, and teacher-priority flags.
2. **Marks-Calibrated Question Bank** — Exam-ready questions with model answers, key bullet points, formulas/examples, difficulty tags (`easy`, `medium`, `hard`), and source references tailored to mark bands (`1-2M`, `3-5M`, `5-7M`).
3. **Micro-Note Revision Cards** — Bite-sized, self-contained revision cards (`definition`, `formula`, `comparison`, `concept`, `steps`, `key_points`, `exam_qa`) formatted for rapid last-minute review and printable A4 grids.
4. **Offline Exports** — Downloadable Q&A sheets, Question Papers, Answer Sheets, Micro-Note grids, and ZIP bundles.

### The Problem & Solution

| Without ExamSprint (Before) | With ExamSprint (After) |
|---|---|
| Unorganized PDFs, PPTs, DOCX, and scattered notes | Structured chapter-by-chapter workspace |
| Massive syllabus with unclear topic priorities | AI-mapped topics with PYQ & teacher priority tags |
| Hours wasted writing manual notes & answers | Marks-calibrated Q&A and instant Micro-Note cards |
| No structured revision plan before exams | Filterable Question Bank, A4 printable cards & exports |

---

## 2. Core Features

1. **Modern SaaS Landing Page (`#home`)**
   - Floating glassmorphic navbar, deep-navy hero with interactive product showcase, 6 core feature cards, 3-step visual workflow, Before/After comparison, interactive Product Preview tabs, and seamless transition into the Dashboard.
2. **Preparation Dashboard (`#dashboard`)**
   - Manage multiple subjects/exams in one place, track preparation status (`draft`, `generating`, `complete`, `failed`), open results, edit configurations, or return to the landing overview.
3. **4-Step Preparation Wizard (`#wizard`)**
   - **Step 1 — Subject Setup:** Subject name, preparation title, chapter count, exam context, exam date, overall instructions, and preparation style.
   - **Step 2 — Chapter Configuration & Uploads:** Per-chapter name, description, question count, marks distribution (`1-2`, `3-5`, `5-7`), answer depth, and categorized file uploads (`notes`, `pyqs`, `teacher`, `syllabus`, etc.) supporting `.pdf`, `.pptx`, `.ppt`, `.docx`, `.doc`, and `.txt`.
   - **Step 3 — Review:** Readiness check highlighting any chapters missing content.
   - **Step 4 — Save & Generate:** Save for later or immediately trigger the AI pipeline.
4. **Real-Time AI Generation Progress (`#progress`)**
   - Live Server-Sent Events (SSE) stream per chapter showing progress across all pipeline stages from `0%` to `100%`, followed by automatic redirect to Results.
5. **Interactive Results Workspace (`#results`)**
   - **Questions Tab:** Filter by chapter, marks, and difficulty; reveal/hide model answers; star/save, inline edit, AI-regenerate individual questions, or delete.
   - **Topic Coverage Tab:** Visual topic cards grouped by chapter with importance badges and PYQ/Teacher indicators.
   - **Micro Notes Tab:** Color-coded revision cards with formulas, bullet points, steps, memory tips, inline editing, and deletion.
6. **Export Center (`#export`)**
   - Live preview iframe and download support for Q&A, Question Paper, Answer Sheet, Micro Notes (configurable cards-per-page A4 layout), and full ZIP bundle.
7. **Live Groq AI + Mock Mode Support**
   - Uses Groq API with dynamic active-model discovery (`models.list()`) and automatic fallback chain, plus a built-in Mock Mode for offline development and testing without an API key.

---

## 3. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend (HTML / CSS / Vanilla JS ES Modules)"]
        LP["Landing Page (#home)"]
        DB["Dashboard (#dashboard)"]
        WZ["4-Step Wizard (#wizard)"]
        PR["SSE Progress (#progress)"]
        RS["Results Workspace (#results)"]
        EX["Export Center (#export)"]
    end

    subgraph Backend["FastAPI Backend (Python 3.12)"]
        API["REST & SSE API Routers (/api/*)"]
        EXT["Document Extractor (PyMuPDF, python-pptx, python-docx)"]
        VAL["Programmatic Validators"]
        EXP["Export Generator (HTML / PDF / ZIP)"]
    end

    subgraph AI["AI Orchestration (LangChain + LangGraph)"]
        LG["9-Node Chapter StateGraph (+ Sequential Fallback)"]
        GC["GroqClient (Dynamic Model Discovery + Mock Fallback)"]
        GROQ["Groq Cloud API"]
    end

    subgraph Storage["Persistence Layer"]
        SQL["PostgreSQL / SQLite (SQLAlchemy ORM + Alembic)"]
        FS["Local File Storage (storage/uploads & storage/generated)"]
    end

    Client <-->|"HTTP JSON + Multipart + SSE"| API
    API --> EXT
    API --> LG
    API --> EXP
    API <--> SQL
    EXT <--> FS
    EXP <--> FS
    LG --> VAL
    LG --> GC
    GC <-->|"HTTPS (Live Mode)"| GROQ
```

---

## 4. User Journey & AI Pipeline Flow Diagrams

### 4.1 End-to-End User Flow

```mermaid
flowchart LR
    A["Open App (Landing Page)"] -->|"Click Start Preparing"| B["Dashboard (My Preparations)"]
    B -->|"Click + New Preparation"| C["Wizard Step 1: Subject Setup"]
    C --> D["Wizard Step 2: Chapters & File Uploads"]
    D --> E["Wizard Step 3: Review Readiness"]
    E --> F["Wizard Step 4: Save & Start Generation"]
    F --> G["Progress Page (Live SSE Updates)"]
    G -->|"Auto-redirect on Complete"| H["Results Workspace"]
    H --> H1["Questions Tab (Filter / Edit / Regen)"]
    H --> H2["Topic Coverage Tab"]
    H --> H3["Micro Notes Tab (Edit Cards)"]
    H -->|"Click Export"| I["Export Center (Preview & Download)"]
```

### 4.2 LangGraph Chapter AI Pipeline (9 Nodes)

Each chapter with a description or uploaded documents runs asynchronously through the following workflow in `backend/app/ai/graphs/chapter_graph.py`:

```mermaid
flowchart TD
    S(["Start Chapter Job"]) --> N1["1. validate_inputs (5%)"]
    N1 -->|"Valid"| N2["2. extract_documents (10%)"]
    N1 -->|"Invalid"| N10
    N2 --> N3["3. normalize_sources (15%)"]
    N3 --> N4["4. chapter_analysis -> Topic Map (25%)"]
    N4 --> N5["5. question_planning -> Question Plan (40%)"]
    N5 --> N6["6. question_generation -> Q&A Set (60%)"]
    N6 --> N7["7. question_validator -> Quality Check (75%)"]
    N7 -->|"Count severely off & retry < 1"| N6
    N7 -->|"Passed / Retry exhausted"| N8["8. micro_note_generation -> Revision Cards (85%)"]
    N8 --> N9["9. persist_results -> Save to DB (95%)"]
    N9 --> N10["10. complete -> Emit Done SSE (100%)"]
```

---

## 5. Tech Stack

| Layer | Technology | Role in ExamSprint |
|---|---|---|
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES Modules) | Zero-build modular SPA with custom design tokens, responsive grid layouts, and SSE client |
| **Backend Framework** | Python 3.12, FastAPI, Uvicorn | REST APIs, static frontend serving, background tasks, and SSE streaming |
| **AI Orchestration** | LangChain, LangGraph (`StateGraph`) | Stateful multi-step chapter workflow with conditional validation/retry & sequential fallback |
| **LLM Provider** | Groq API (`groq` SDK, `langchain-groq`) | Fast inference with dynamic model discovery (`models.list()`), fallback chain, and Mock Mode |
| **Document Processing** | PyMuPDF (`fitz`), `python-pptx`, `python-docx` | Page/slide/paragraph text extraction and normalization for PDF, PPTX, DOCX, and TXT |
| **Database & ORM** | SQLAlchemy 2.x, Alembic, PostgreSQL (`psycopg2-binary`) / SQLite | Relational persistence; PostgreSQL for production/Docker, SQLite for zero-config local dev |
| **Validation & Schemas** | Pydantic v2, `pydantic-settings` | Request/response schemas, environment config, and programmatic Q&A/card validators |
| **Export Engine** | HTML/CSS A4 Print Templates, `reportlab` / `weasyprint`, `zipfile` | Printable A4 cards, Q&A sheets, question papers, answer sheets, and ZIP bundles |
| **Testing & DevOps** | `pytest`, `pytest-asyncio`, `httpx`, Docker & Docker Compose | Unit tests, SQLite-backed E2E integration tests, and containerized deployment |

---

## 6. Database Schema (ORM Models)

All tables are defined in `backend/app/models/` and initialized automatically on startup via `init_db()`:

1. **`preparations`** — Subject, title, exam context, exam date, overall instructions, preparation style, status.
2. **`chapters`** — Linked to `preparation_id`; stores chapter number, name, description, `question_count`, `marks_distribution` (JSON), `difficulty_mix` (JSON), `answer_depth`, status.
3. **`documents`** — Linked to `chapter_id`; stores original & stored filenames, `source_category` (`notes`, `pyqs`, `teacher`, etc.), `file_type`, `file_size`, `extraction_status`, `extracted_text`, `page_count`.
4. **`topic_maps`** — Linked to `chapter_id`; stores `topic`, `subtopics`, `summary`, `importance`, `evidence_references`, `is_explicit`, `is_pyq_derived`, `is_teacher_priority`.
5. **`questions`** — Linked to `chapter_id` and `topic_id`; stores `question_text`, `marks`, `difficulty`, `question_type`, `answer_text`, `answer_points`, `formula_example`, `diagram_description`, `source_references`, `origin_type`, `confidence`, `validation_status`, `is_saved`, `is_edited`.
6. **`micro_notes`** — Linked to `chapter_id`; stores `topic`, `card_type`, `title`, `content` (JSON), `importance`, `source_references`, `sort_order`.
7. **`generation_jobs`** — Tracks background job `status`, current `stage`, `progress` (`0.0–1.0`), `model_name`, `prompt_version`, and `error`.

---

## 7. API Endpoints Summary (`/api`)

| Domain | Endpoints |
|---|---|
| **Health** | `GET /api/health` |
| **Preparations** | `POST /api/preparations`, `GET /api/preparations`, `GET /api/preparations/{id}`, `PATCH /api/preparations/{id}`, `DELETE /api/preparations/{id}` |
| **Chapters** | `GET /api/preparations/{id}/chapters`, `GET /api/chapters/{id}`, `PATCH /api/chapters/{id}`, `DELETE /api/chapters/{id}`, `GET /api/chapters/{id}/topics` |
| **Documents** | `POST /api/chapters/{id}/documents`, `GET /api/chapters/{id}/documents`, `DELETE /api/documents/{id}` |
| **Generation & Jobs** | `POST /api/chapters/{id}/generate`, `POST /api/preparations/{id}/generate-all`, `GET /api/jobs/{job_id}`, `GET /api/jobs/{job_id}/events` (SSE), `GET /api/chapters/{id}/results`, `POST /api/chapters/{id}/analyze`, `POST /api/chapters/{id}/plan`, `POST /api/chapters/{id}/micro-notes/generate` |
| **Questions** | `GET /api/preparations/{id}/questions`, `PATCH /api/questions/{id}`, `DELETE /api/questions/{id}`, `POST /api/questions/{id}/regenerate` |
| **Micro Notes** | `GET /api/chapters/{id}/micro-notes`, `PATCH /api/micro-notes/{id}`, `DELETE /api/micro-notes/{id}` |
| **Exports** | `GET /api/preparations/{id}/export-preview`, `POST /api/exports/questions`, `POST /api/exports/micro-notes`, `POST /api/exports/question-paper`, `POST /api/exports/answer-sheet`, `POST /api/exports/all` (ZIP) |

---

## 8. Project Structure

```text
examsprint/
├── backend/
│   ├── app/
│   │   ├── ai/
│   │   │   ├── graphs/chapter_graph.py    # LangGraph 9-node pipeline + sequential fallback
│   │   │   ├── prompts/prompts.py         # Versioned AI prompts (v1.0)
│   │   │   ├── schemas/ai_schemas.py      # Structured AI output schemas
│   │   │   ├── validators/validators.py   # Q&A & micro-note quality validators
│   │   │   └── groq_client.py             # Groq API wrapper + dynamic discovery + mock mode
│   │   ├── api/                           # FastAPI routers (health, preparations, chapters, etc.)
│   │   ├── database/db.py                 # SQLAlchemy engine, SessionLocal, init_db
│   │   ├── models/                        # ORM models (7 tables)
│   │   ├── schemas/api_schemas.py         # Pydantic request/response schemas
│   │   ├── services/extraction/           # PDF, PPTX, DOCX, TXT text extractor
│   │   ├── config.py                      # Settings via pydantic-settings
│   │   └── main.py                        # FastAPI entry point, CORS, lifespan, static mount
│   ├── alembic/                           # Database migration setup
│   ├── storage/                           # Uploaded & generated export files
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── css/                               # tokens, base, layout, components, pages, landing
│   ├── js/
│   │   ├── pages/                         # landing, dashboard, wizard, progress, results, micro-notes, export
│   │   ├── api.js                         # Fetch + SSE API client
│   │   ├── app.js                         # Hash router & app initialization
│   │   ├── state.js                       # Client state singleton
│   │   └── utils.js                       # Toasts, badges, formatters, DOM helpers
│   └── index.html                         # SPA shell
├── tests/backend/
│   ├── test_validators.py                 # Unit tests for validators & extraction
│   └── test_integration.py                # End-to-end API flow test (SQLite + Mock Mode)
├── docs/                                  # Additional architecture & prompt docs
├── docker-compose.yml
└── EXAMSPRINT_PROJECT_REPORT.md           # This report
```

---

## 9. Setup & Run Guide

### Option A: Local Development (SQLite — Recommended for Quick Start)

1. **Configure `backend/.env`:**
   ```env
   APP_ENV=development
   APP_HOST=0.0.0.0
   APP_PORT=8000
   DATABASE_URL=sqlite:///./examsprint.db
   GROQ_API_KEY=your_groq_api_key_here
   GROQ_MODEL=llama-3.1-8b-instant
   MOCK_MODE=false
   FRONTEND_ORIGIN=http://localhost:5500
   ```
   *(Set `MOCK_MODE=true` or leave `GROQ_API_KEY` empty to run in simulated Mock Mode without an API key.)*

2. **Activate the virtual environment and start the backend:**
   ```powershell
   cd "C:\Users\Niranjan\OneDrive\Desktop\sigma web devlopment\exam_helper\examsprint\backend"
   .venv\Scripts\Activate.ps1
   python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```

3. **Open ExamSprint in your browser:**
   - **Direct via Backend:** Open `http://localhost:8000/`
   - **Via Separate Frontend Server (port 5500):**
     ```powershell
     cd "C:\Users\Niranjan\OneDrive\Desktop\sigma web devlopment\exam_helper\examsprint\frontend"
     python -m http.server 5500
     ```
     Then open `http://localhost:5500/`.

### Option B: Docker Compose (PostgreSQL + Backend + Frontend)
```powershell
cd "C:\Users\Niranjan\OneDrive\Desktop\sigma web devlopment\exam_helper\examsprint"
docker compose up --build
```

### Running Tests
```powershell
cd "C:\Users\Niranjan\OneDrive\Desktop\sigma web devlopment\exam_helper\examsprint"
.\backend\.venv\Scripts\python.exe -m pytest tests/backend/test_validators.py -v
```
