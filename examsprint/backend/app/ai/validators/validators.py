"""Quality validators for AI-generated content."""
import re
from typing import List, Dict, Any
from app.ai.schemas.ai_schemas import ValidationReport


def validate_question_set(
    questions: List[Dict],
    expected_count: int,
    chapter_id: str,
    marks_distribution: Dict[str, int]
) -> ValidationReport:
    """Programmatic validation of generated questions."""
    flags = []
    
    # Count check
    actual_count = len(questions)
    if actual_count != expected_count:
        flags.append(f"Expected {expected_count} questions, got {actual_count}")
    
    # Marks validation
    invalid_marks = 0
    for q in questions:
        m = q.get("marks", 0)
        if m not in [1, 2, 3, 4, 5, 6, 7]:
            invalid_marks += 1
            flags.append(f"Invalid marks value: {m}")
    
    # Required fields check
    required_fields = ["question_text", "answer_text", "marks"]
    for i, q in enumerate(questions):
        for field in required_fields:
            if not q.get(field):
                flags.append(f"Q{i+1}: Missing required field '{field}'")
    
    # Answer length heuristic
    for i, q in enumerate(questions):
        answer = q.get("answer_text", "")
        marks = q.get("marks", 2)
        if marks <= 2 and len(answer) > 500:
            flags.append(f"Q{i+1}: Answer may be too long for {marks}-mark question")
        elif marks >= 5 and len(answer) < 100:
            flags.append(f"Q{i+1}: Answer may be too short for {marks}-mark question")
    
    # Duplicate detection (simple)
    duplicates = 0
    questions_texts = [q.get("question_text", "").lower().strip() for q in questions]
    seen = set()
    for t in questions_texts:
        simplified = re.sub(r'\W+', ' ', t).strip()
        words = set(simplified.split())
        for s in seen:
            s_words = set(s.split())
            if len(words) > 3 and len(s_words) > 3:
                overlap = len(words & s_words) / max(len(words), len(s_words))
                if overlap > 0.8:
                    duplicates += 1
                    flags.append("Potential duplicate question detected")
                    break
        seen.add(simplified)
    
    # Low confidence check
    low_conf = sum(1 for q in questions if q.get("confidence", 1.0) < 0.6)
    
    passed = len(flags) == 0 and actual_count >= expected_count - 1
    
    return ValidationReport(
        chapter_id=chapter_id,
        total_questions=actual_count,
        expected_questions=expected_count,
        duplicates_found=duplicates,
        invalid_marks=invalid_marks,
        low_confidence=low_conf,
        flags=flags,
        passed=passed
    )


def validate_micro_notes(cards: List[Dict], chapter_id: str) -> Dict[str, Any]:
    """Validate micro note cards."""
    issues = []
    valid_types = {"definition", "formula", "comparison", "concept", "steps", "key_points", "exam_qa"}
    
    for i, card in enumerate(cards):
        if not card.get("title"):
            issues.append(f"Card {i+1}: Missing title")
        if not card.get("content"):
            issues.append(f"Card {i+1}: Empty content")
        if card.get("card_type") not in valid_types:
            issues.append(f"Card {i+1}: Invalid card_type '{card.get('card_type')}'")
        # Check content not too long
        content_str = str(card.get("content", ""))
        if len(content_str) > 2000:
            issues.append(f"Card {i+1}: Content may be too long for a revision card")
    
    # Duplicate title check
    titles = [c.get("title", "").lower() for c in cards]
    if len(titles) != len(set(titles)):
        issues.append("Duplicate card titles detected")
    
    return {"valid": len(issues) == 0, "issues": issues, "card_count": len(cards)}

