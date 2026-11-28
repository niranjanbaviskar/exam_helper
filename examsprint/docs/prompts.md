# ExamSprint Prompt System

Prompts live in `backend/app/ai/prompts/prompts.py` and are versioned (`PROMPT_VERSION = "v1.0"`).

1. **Prompt A — Chapter Analyzer**: Extracts topics, subtopics, importance, gaps, PYQ-derived flags (strictly grounded in uploaded PYQs), and teacher-priority flags.
2. **Prompt B — Question Planner**: Plans exact question count across configured marks bands (`1-2`, `3-5`, `5-7`), difficulty mix, and topic coverage.
3. **Prompt C — Question & Answer Generator**: Produces marks-aware answers grounded in source material with formulas, key points, and source references.
4. **Prompt D — Micro Note Generator**: Generates compact, self-contained revision cards (`definition`, `formula`, `comparison`, `concept`, `steps`, `key_points`, `exam_qa`) while leaving physical A4 layout to the frontend/export renderer.
5. **Prompt E — Quality Reviewer**: Conditional reviewer for low-confidence or flagged items.

