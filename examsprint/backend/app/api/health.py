"""Health check endpoint."""
from fastapi import APIRouter
from app.config import settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def health():
    return {
        "status": "ok",
        "app": "ExamSprint",
        "version": "1.0.0",
        "ai_mode": "mock" if settings.use_mock else "live",
        "groq_model": settings.GROQ_MODEL,
        "mock_mode": settings.MOCK_MODE
    }

