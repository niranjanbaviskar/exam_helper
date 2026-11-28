"""FastAPI main application entry point."""
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path

from app.config import settings
from app.database.db import init_db

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("ExamSprint starting up...")
    try:
        init_db()
        logger.info("Database initialized successfully")
    except Exception as e:
        logger.error(f"Database initialization failed: {e}")
        logger.warning("Running without database - check DATABASE_URL in .env")
    mode = "MOCK" if settings.use_mock else "LIVE (Groq)"
    logger.info(f"AI Mode: {mode}")
    logger.info(f"ExamSprint ready on http://{settings.APP_HOST}:{settings.APP_PORT}")
    yield
    # Shutdown (nothing needed)


app = FastAPI(
    title="ExamSprint API",
    description="AI-powered engineering exam preparation platform",
    version="1.0.0",
    lifespan=lifespan
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN, "http://localhost:5500", "http://127.0.0.1:5500",
                   "http://localhost:3000", "null", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Import and register routers
from app.api import preparations, chapters, documents, generate, questions, micro_notes, exports, health

app.include_router(health.router, prefix="/api")
app.include_router(preparations.router, prefix="/api")
app.include_router(chapters.router, prefix="/api")
app.include_router(documents.router, prefix="/api")
app.include_router(generate.router, prefix="/api")
app.include_router(questions.router, prefix="/api")
app.include_router(micro_notes.router, prefix="/api")
app.include_router(exports.router, prefix="/api")

# Serve frontend static files
frontend_path = Path(__file__).parent.parent.parent.parent / "frontend"
if frontend_path.exists():
    if (frontend_path / "css").exists():
        app.mount("/css", StaticFiles(directory=str(frontend_path / "css")), name="frontend-css")
    if (frontend_path / "js").exists():
        app.mount("/js", StaticFiles(directory=str(frontend_path / "js")), name="frontend-js")
    app.mount("/static", StaticFiles(directory=str(frontend_path)), name="frontend")

    @app.get("/")
    async def serve_index():
        return FileResponse(str(frontend_path / "index.html"))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.APP_HOST, port=settings.APP_PORT, reload=True)

