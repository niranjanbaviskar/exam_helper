"""End-to-end integration tests for ExamSprint API (mock AI mode + SQLite)."""
import os
import sys
import time
import pytest

# Force SQLite & mock mode for integration tests before importing app
os.environ["DATABASE_URL"] = "sqlite:///./test_examsprint.db"
os.environ["MOCK_MODE"] = "true"
os.environ["GROQ_API_KEY"] = ""

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "backend"))

from fastapi.testclient import TestClient
from app.main import app
from app.database.db import init_db, engine, Base


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    init_db()
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(bind=engine)
    if os.path.exists("./test_examsprint.db"):
        os.remove("./test_examsprint.db")


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["ai_mode"] == "mock"


def test_full_preparation_workflow(client):
    # 1. Create preparation with 2 chapters
    res = client.post("/api/preparations", json={
        "title": "Midsem Prep",
        "subject": "Machine Learning",
        "chapter_count": 2,
        "exam_context": "B.Tech Sem 6",
        "preparation_style": "balanced"
    })
    assert res.status_code == 200
    prep = res.json()
    prep_id = prep["id"]

    # 2. List chapters
    res = client.get(f"/api/preparations/{prep_id}/chapters")
    assert res.status_code == 200
    chapters = res.json()
    assert len(chapters) == 2
    ch1_id = chapters[0]["id"]
    ch2_id = chapters[1]["id"]

    # 3. Update chapter 1 with description and marks config
    res = client.patch(f"/api/chapters/{ch1_id}", json={
        "name": "Supervised Learning",
        "description": "Linear regression, logistic regression, decision trees, SVMs.",
        "question_count": 10,
        "marks_distribution": {"1-2": 3, "3-5": 4, "5-7": 3}
    })
    assert res.status_code == 200
    assert res.json()["name"] == "Supervised Learning"

    # 4. Upload a TXT document to chapter 1
    res = client.post(
        f"/api/chapters/{ch1_id}/documents",
        data={"source_category": "notes"},
        files={"files": ("ml_notes.txt", b"Linear regression minimizes MSE. Ridge uses L2, Lasso uses L1.", "text/plain")}
    )
    assert res.status_code == 200
    docs = res.json()
    assert len(docs) == 1
    assert docs[0]["extraction_status"] == "success"

    # 5. Chapter 2 has no content -> generation should fail with 400
    res = client.post(f"/api/chapters/{ch2_id}/generate", json={"generate_micro_notes": True})
    assert res.status_code == 400

    # 6. Trigger generation for chapter 1
    res = client.post(f"/api/chapters/{ch1_id}/generate", json={"generate_micro_notes": True})
    assert res.status_code == 200
    job_id = res.json()["job_id"]

    # Wait briefly for background task to complete
    for _ in range(20):
        job_res = client.get(f"/api/jobs/{job_id}").json()
        if job_res["status"] in ("complete", "failed"):
            break
        time.sleep(0.2)

    assert job_res["status"] == "complete"

    # 7. Fetch chapter results
    res = client.get(f"/api/chapters/{ch1_id}/results")
    assert res.status_code == 200
    results = res.json()
    assert len(results["topics"]) >= 1
    assert len(results["questions"]) == 10
    assert len(results["micro_notes"]) >= 1

    # 8. Edit a question
    q_id = results["questions"][0]["id"]
    res = client.patch(f"/api/questions/{q_id}", json={
        "question_text": "Edited: Explain Ridge vs Lasso regression.",
        "is_saved": True
    })
    assert res.status_code == 200
    assert res.json()["is_edited"] is True
    assert res.json()["is_saved"] is True

    # 9. Regenerate a question
    res = client.post(f"/api/questions/{q_id}/regenerate")
    assert res.status_code == 200

    # 10. Edit a micro-note card
    mn_id = results["micro_notes"][0]["id"]
    res = client.patch(f"/api/micro-notes/{mn_id}", json={"title": "Updated Card Title"})
    assert res.status_code == 200
    assert res.json()["title"] == "Updated Card Title"

    # 11. Export preview & downloads (Q&A, micro-notes 6/9/12, ZIP bundle)
    for etype in ("qa", "questions_only", "answers_only", "micro_notes"):
        prev = client.get(f"/api/preparations/{prep_id}/export-preview?export_type={etype}&cards_per_page=9")
        assert prev.status_code == 200
        assert "ExamSprint" in prev.text or "Revision Cards" in prev.text

    zip_res = client.post("/api/exports/all", json={"preparation_id": prep_id, "cards_per_page": 9})
    assert zip_res.status_code == 200
    assert zip_res.headers["content-type"] == "application/zip"

    # 12. Delete preparation
    del_res = client.delete(f"/api/preparations/{prep_id}")
    assert del_res.status_code == 200

