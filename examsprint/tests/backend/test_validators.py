"""Backend unit tests."""
import pytest
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'backend'))

from app.ai.validators.validators import validate_question_set, validate_micro_notes


def make_question(marks=2, q="What is X?", a="X is a concept.", confidence=0.9):
    return {
        "question_text": q,
        "answer_text": a,
        "marks": marks,
        "difficulty": "medium",
        "question_type": "Define",
        "confidence": confidence,
        "source_references": []
    }


class TestValidators:
    def test_correct_count(self):
        qs = [make_question() for _ in range(10)]
        report = validate_question_set(qs, 10, "ch-1", {"1-2": 3, "3-5": 4, "5-7": 3})
        assert report.total_questions == 10

    def test_wrong_count_flagged(self):
        qs = [make_question() for _ in range(5)]
        report = validate_question_set(qs, 10, "ch-1", {})
        assert not report.passed
        assert len(report.flags) > 0

    def test_invalid_marks(self):
        qs = [make_question(marks=99)]
        report = validate_question_set(qs, 1, "ch-1", {})
        assert report.invalid_marks > 0

    def test_low_confidence(self):
        qs = [make_question(confidence=0.3) for _ in range(5)]
        report = validate_question_set(qs, 5, "ch-1", {})
        assert report.low_confidence == 5

    def test_duplicate_detection(self):
        same = "What is machine learning exactly define it?"
        qs = [make_question(q=same) for _ in range(3)]
        report = validate_question_set(qs, 3, "ch-1", {})
        assert report.duplicates_found > 0

    def test_micro_note_valid(self):
        cards = [
            {"title": "Ridge vs Lasso", "card_type": "comparison",
             "content": {"sections": [{"heading": "Ridge", "bullets": ["L2 penalty"]}]}},
            {"title": "Gradient Descent", "card_type": "steps",
             "content": {"steps": ["Initialize", "Compute gradient", "Update"]}}
        ]
        result = validate_micro_notes(cards, "ch-1")
        assert result["valid"] is True

    def test_micro_note_invalid_type(self):
        cards = [{"title": "Test", "card_type": "unknown_type", "content": {}}]
        result = validate_micro_notes(cards, "ch-1")
        assert result["valid"] is False

    def test_micro_note_duplicate_titles(self):
        cards = [
            {"title": "Same Title", "card_type": "concept", "content": {}},
            {"title": "Same Title", "card_type": "concept", "content": {}}
        ]
        result = validate_micro_notes(cards, "ch-1")
        assert result["valid"] is False


class TestExtractor:
    def test_txt_extraction(self, tmp_path):
        from app.services.extraction.extractor import extract_text
        txt_file = tmp_path / "test.txt"
        txt_file.write_text("Hello World\nSecond line\nThird line")
        text, count, meta = extract_text(str(txt_file), "txt")
        assert "Hello World" in text
        assert meta["source_type"] == "txt"

    def test_unsupported_type(self, tmp_path):
        from app.services.extraction.extractor import extract_text
        bad_file = tmp_path / "file.xyz"
        bad_file.write_text("dummy")
        with pytest.raises(ValueError):
            extract_text(str(bad_file), "xyz")

    def test_missing_file(self):
        from app.services.extraction.extractor import extract_text
        with pytest.raises(FileNotFoundError):
            extract_text("/nonexistent/path/file.txt", "txt")


class TestConfig:
    def test_settings_load(self):
        from app.config import settings
        assert settings.APP_PORT == 8000
        assert settings.MAX_UPLOAD_MB > 0

    def test_mock_mode(self):
        from app.config import settings
        # In test env without GROQ key, should be mock
        assert isinstance(settings.use_mock, bool)

