# ExamSprint

> AI-powered engineering exam preparation platform

**From scattered study material and a large syllabus to an exam-ready question bank and printable revision kit—in one workflow.**

---

## Features

- 📚 **Multi-chapter preparation wizard** — configure subject, chapters, marks distribution
- 📎 **Document uploads** — PDF, PPTX, DOCX, TXT extraction with page/slide metadata
- 🤖 **AI workflow** (LangGraph + Groq) — topic analysis → question planning → Q&A generation → validation
- 📋 **Question bank** — filter, reveal answers, edit, regenerate, star questions
- 🗺️ **Topic coverage map** — importance levels, PYQ-derived flags, teacher priority
- 📇 **Micro-note cards** — 6/9/12 per A4 page, print-ready
- 📥 **PDF export** — Q&A PDF, question paper, answer sheet, micro notes
- ⚡ **Mock mode** — works without a Groq API key for demo/testing

---

## Quick Start

### Prerequisites
- Python 3.11+
- PostgreSQL 14+ (or use Docker)
- Node.js (optional, for live-reloading frontend)

### 1. Clone & Setup

```bash
cd examsprint
cp .env.example .env
# Edit .env — add your GROQ_API_KEY to enable live AI
```

### 2. Database

**Option A — Docker (recommended):**
```bash
docker compose up db -d
```

**Option B — Local PostgreSQL:**
```sql
CREATE USER examsprint WITH PASSWORD 'password';
CREATE DATABASE examsprint OWNER examsprint;
```

### 3. Backend

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Mac/Linux:
source .venv/bin/activate

pip install -r requirements.txt
cd ..

# Start backend (from examsprint/ root):
cd backend
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`.
API docs: `http://localhost:8000/docs`
Health: `http://localhost:8000/api/health`

### 4. Frontend

Open `frontend/index.html` in a browser **via a local server** (required for ES modules):

**Option A — VS Code Live Server:** Right-click `index.html` → Open with Live Server

**Option B — Python:**
```bash
cd frontend
python -m http.server 5500
# Then open http://localhost:5500
```

**Option C — npx serve:**
```bash
cd frontend
npx serve -p 5500
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql+psycopg2://examsprint:password@localhost:5432/examsprint` | PostgreSQL URL |
| `GROQ_API_KEY` | (empty) | Groq API key — leave empty for mock mode |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq model name |
| `MOCK_MODE` | `true` | Force mock mode (set `false` with real key) |
| `MAX_UPLOAD_MB` | `25` | Max file upload size |
| `UPLOAD_DIR` | `./storage/uploads` | Upload storage path |
| `GENERATED_DIR` | `./storage/generated` | Export storage path |
| `FRONTEND_ORIGIN` | `http://localhost:5500` | CORS origin for frontend |

---

## Docker Compose (All Services)

```bash
# Start everything
docker compose up --build

# Frontend: open http://localhost:5500 (or serve frontend/ separately)
# Backend: http://localhost:8000
# DB: localhost:5432
```

---

## Running Tests

```bash
cd examsprint
cd backend
source .venv/bin/activate  # or .venv\Scripts\activate on Windows

# Run all tests
python -m pytest ../tests/backend/ -v

# Run specific test file
python -m pytest ../tests/backend/test_validators.py -v
```

---

## AI Mode

| Mode | Description |
|------|-------------|
| **Mock** | Returns realistic simulated responses. No API key needed. Perfect for UI testing. |
| **Live** | Uses Groq API with LangGraph workflow. Requires valid `GROQ_API_KEY`. |

Switch by setting `GROQ_API_KEY` and `MOCK_MODE=false` in `.env`.

---

## Project Structure

```
examsprint/
├── frontend/           # HTML/CSS/Vanilla JS SPA
│   ├── index.html
│   ├── css/            # Design tokens, base, layout, components, pages
│   └── js/
│       ├── app.js      # Main entry, navigation
│       ├── api.js      # Fetch-based API client
│       ├── state.js    # Global state
│       ├── utils.js    # UI helpers, toast, badges
│       └── pages/      # Dashboard, Wizard, Progress, Results, Export
├── backend/
│   └── app/
│       ├── main.py         # FastAPI app
│       ├── config.py       # Settings
│       ├── api/            # Route handlers
│       ├── models/         # SQLAlchemy ORM
│       ├── schemas/        # Pydantic API schemas
│       ├── database/       # DB session, init
│       ├── ai/
│       │   ├── groq_client.py      # Groq + mock client
│       │   ├── prompts/            # Prompt templates (versioned)
│       │   ├── schemas/            # AI output schemas
│       │   ├── graphs/             # LangGraph workflow
│       │   └── validators/         # Programmatic checks
│       └── services/
│           └── extraction/         # PDF/PPTX/DOCX/TXT extractor
├── tests/              # Pytest test suite
├── storage/            # Uploads + generated files (gitignored)
├── .env.example
├── docker-compose.yml
└── README.md
```

---

## API Reference

Full OpenAPI docs at `http://localhost:8000/docs`

Key endpoints:
- `GET /api/health` — Health check + AI mode
- `POST /api/preparations` — Create preparation
- `GET /api/preparations` — List preparations
- `POST /api/chapters/{id}/generate` — Trigger AI generation
- `GET /api/jobs/{id}/events` — SSE progress stream
- `POST /api/exports/questions` — Export Q&A PDF
- `POST /api/exports/micro-notes` — Export micro note cards

---

## Known Limitations

1. **PDF export** requires Playwright or WeasyPrint installed. Without these, the app exports HTML which you can print via browser Ctrl+P.
2. **Image/scanned PDF OCR** (Tesseract/PaddleOCR) is not included in the base install. Text-based PDFs work fully.
3. **LangGraph** requires installation (`pip install langgraph`). The system falls back to a sequential pipeline if not available.
4. **Multi-user auth** is not implemented — single-user local mode only.
5. **Background job durability** — jobs run in-process and are lost on server restart.

---

## Implemented Features ✅

- [x] Preparation wizard (subject → chapters → config → review → generate)
- [x] Chapter-wise file uploads (PDF, PPTX, DOCX, TXT)
- [x] Document text extraction with page/slide metadata
- [x] LangGraph AI workflow (or sequential fallback)
- [x] Mock AI mode with realistic sample data
- [x] Groq API integration (live mode)
- [x] Topic map generation and analysis
- [x] Marks-aware question planning (1-2, 3-5, 5-7 mark bands)
- [x] Q&A generation with depth calibration
- [x] Programmatic validation (count, marks, duplicates, confidence)
- [x] Micro-note card generation (6 card types)
- [x] SSE real-time progress streaming
- [x] Results workspace (Question Bank, Topic Coverage, Micro Notes, Export)
- [x] Answer reveal/collapse
- [x] Question edit, regenerate, delete, star
- [x] Micro note cards (6/9/12 per page layout picker)
- [x] HTML/CSS export templates (A4 PDF)
- [x] Export preview in iframe
- [x] Responsive design (desktop + tablet + mobile)
- [x] PostgreSQL database with auto-initialization
- [x] Docker Compose setup
- [x] Unit tests (validators, extractor, config)
- [x] Prompt templates versioned in dedicated module

