"""Groq LLM client with mock mode fallback and automatic model selection."""
import json
import re
import logging
from typing import Any, Dict, Optional
from app.config import settings

logger = logging.getLogger(__name__)

# Ordered list of modern Groq chat models to try if dynamic discovery is unavailable.
GROQ_MODEL_FALLBACK_CHAIN = [
    "llama-3.3-70b-versatile",
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "openai/gpt-oss-120b",
    "qwen/qwen3-32b",
    "llama-3.1-8b-instant",
]

# Non-chat / audio / safety models to ignore when listing Groq models
_NON_CHAT_MODEL_KEYWORDS = (
    "whisper",
    "guard",
    "tts",
    "orpheus",
    "safeguard",
    "prompt-guard",
)

# Error signatures that mean "this model doesn't exist here — try the next one"
_MODEL_UNAVAILABLE_SIGNALS = (
    "404",
    "model_not_found",
    "does not exist",
    "model_decommissioned",
    "decommissioned",
    "no longer supported",
    "deprecated",
)


class GroqClient:
    """Wrapper around Groq API with mock mode support and automatic model discovery."""
    
    def __init__(self):
        self.mock_mode = settings.use_mock
        self.model = settings.GROQ_MODEL.strip()
        self._client = None
        self._resolved_model = None
        
        if not self.mock_mode:
            try:
                from groq import Groq
                self._client = Groq(api_key=settings.GROQ_API_KEY, timeout=30.0)
                self._resolved_model = self._probe_model()
                logger.info(f"Groq client ready. Using model: {self._resolved_model} (mock_mode={self.mock_mode})")
            except Exception as e:
                logger.warning(f"Groq init failed, falling back to mock: {e}")
                self.mock_mode = True

    def _is_model_unavailable(self, err_str: str) -> bool:
        """Return True if the error means this model is gone (404 / decommissioned)."""
        err_lower = err_str.lower()
        return any(sig in err_lower for sig in _MODEL_UNAVAILABLE_SIGNALS)

    def _discover_available_models(self) -> list:
        """Query Groq /models API to get currently active chat models on this account."""
        try:
            models_resp = self._client.models.list()
            raw_ids = [m.id for m in getattr(models_resp, "data", []) if getattr(m, "id", None)]
            chat_ids = [
                mid for mid in raw_ids
                if not any(kw in mid.lower() for kw in _NON_CHAT_MODEL_KEYWORDS)
            ]
            if chat_ids:
                logger.info(f"Discovered active Groq chat models: {chat_ids}")
            return chat_ids
        except Exception as e:
            logger.warning(f"Could not list Groq models dynamically ({type(e).__name__}): {e}")
            return []

    def _probe_model(self) -> str:
        """Determine which model to use by probing configured model, then live/fallback models."""
        discovered = self._discover_available_models()
        candidates = []
        for m in [self.model] + GROQ_MODEL_FALLBACK_CHAIN + discovered:
            if m and m not in candidates:
                candidates.append(m)
        # If we discovered live models, prioritize models that actually appear in discovered
        if discovered:
            discovered_set = set(discovered)
            candidates = [m for m in candidates if m in discovered_set] + [
                m for m in candidates if m not in discovered_set
            ]

        for model in candidates:
            try:
                self._client.chat.completions.create(
                    model=model,
                    messages=[{"role": "user", "content": "hi"}],
                    max_tokens=5,
                    timeout=6.0,
                )
                logger.info(f"Model probe succeeded for: {model}")
                return model
            except Exception as e:
                err_str = str(e)
                if self._is_model_unavailable(err_str):
                    logger.warning(f"Model '{model}' unavailable (404/decommissioned), trying next...")
                    continue
                # Network error, auth error, rate limit — keep configured model, don't cascade
                logger.warning(f"Model probe non-fatal error for '{model}': {type(e).__name__}. Using this model anyway.")
                return model
        
        logger.error("All Groq models in fallback chain are unavailable — switching to mock mode")
        self.mock_mode = True
        return self.model

    def chat(self, system: str, human: str, temperature: float = 0.3, max_tokens: int = 4096) -> str:
        """Call Groq chat completion and return raw text."""
        if self.mock_mode:
            return self._mock_response(human)
        
        model_to_use = self._resolved_model or self.model
        
        try:
            response = self._client.chat.completions.create(
                model=model_to_use,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": human}
                ],
                temperature=temperature,
                max_tokens=max_tokens,
            )
            return response.choices[0].message.content
        except Exception as e:
            err_str = str(e)
            # If this model is unavailable (404 or decommissioned), re-probe and retry
            if self._is_model_unavailable(err_str):
                logger.warning(f"Model '{model_to_use}' failed at runtime, re-probing...")
                self._resolved_model = self._probe_model()
                if self.mock_mode:
                    return self._mock_response(human)
                # Retry once with the new model
                try:
                    response = self._client.chat.completions.create(
                        model=self._resolved_model,
                        messages=[
                            {"role": "system", "content": system},
                            {"role": "user", "content": human}
                        ],
                        temperature=temperature,
                        max_tokens=max_tokens,
                    )
                    return response.choices[0].message.content
                except Exception as e2:
                    logger.error(f"Groq retry also failed: {e2}")
                    raise e2
            logger.error(f"Groq API error: {e}")
            raise

    def chat_json(self, system: str, human: str, temperature: float = 0.3, max_tokens: int = 4096) -> Dict[str, Any]:
        """Call Groq and parse JSON response."""
        raw = self.chat(system, human, temperature, max_tokens)
        return self._extract_json(raw)

    def _extract_json(self, text: str) -> Dict[str, Any]:
        """Extract JSON from LLM response (handles markdown code blocks)."""
        # Remove markdown code fences
        clean = re.sub(r'```(?:json)?\s*', '', text).strip().rstrip('`').strip()
        
        # Find JSON object or array
        for pattern in [r'\{[\s\S]*\}', r'\[[\s\S]*\]']:
            match = re.search(pattern, clean)
            if match:
                try:
                    return json.loads(match.group())
                except json.JSONDecodeError:
                    pass
        
        try:
            return json.loads(clean)
        except json.JSONDecodeError as e:
            raise ValueError(f"Could not parse JSON from LLM response: {e}\nRaw: {text[:500]}")

    def _mock_response(self, prompt: str) -> str:
        """Return realistic mock data based on prompt content."""
        p = prompt.lower()
        if p.startswith("analyze this chapter:") or ("source material:" in p and "question plan:" not in p):
            return self._mock_chapter_analysis()
        elif p.startswith("create a question plan for:") or ("total questions:" in p and "marks distribution:" in p):
            return self._mock_question_plan()
        elif p.startswith("generate questions and answers for:") or '"questions":' in p or "answer_text" in p:
            return self._mock_qa_generation()
        elif p.startswith("create revision cards for:") or "card_type" in p or "requested cards:" in p:
            return self._mock_micro_notes()
        return '{"status": "mock_response"}'

    def _mock_chapter_analysis(self) -> str:
        return json.dumps({
            "chapter_id": "mock-chapter",
            "topics": [
                {
                    "topic": "Introduction and Overview",
                    "subtopics": ["History", "Applications", "Importance"],
                    "summary": "Foundational concepts and historical context of the subject",
                    "importance": "high",
                    "is_pyq_derived": False,
                    "is_teacher_priority": False,
                    "evidence_references": ["Chapter description"],
                    "suitable_for_short": True,
                    "suitable_for_long": False
                },
                {
                    "topic": "Core Concepts and Theory",
                    "subtopics": ["Principles", "Theorems", "Definitions"],
                    "summary": "Main theoretical framework and core definitions",
                    "importance": "critical",
                    "is_pyq_derived": False,
                    "is_teacher_priority": False,
                    "evidence_references": ["Chapter notes"],
                    "suitable_for_short": False,
                    "suitable_for_long": True
                },
                {
                    "topic": "Methods and Algorithms",
                    "subtopics": ["Step-by-step procedures", "Worked examples"],
                    "summary": "Practical methods and algorithms with examples",
                    "importance": "high",
                    "is_pyq_derived": False,
                    "is_teacher_priority": False,
                    "evidence_references": [],
                    "suitable_for_short": False,
                    "suitable_for_long": True
                },
                {
                    "topic": "Comparisons and Trade-offs",
                    "subtopics": ["Advantages", "Disadvantages", "Use cases"],
                    "summary": "Comparative analysis of approaches",
                    "importance": "medium",
                    "is_pyq_derived": False,
                    "is_teacher_priority": False,
                    "evidence_references": [],
                    "suitable_for_short": True,
                    "suitable_for_long": True
                },
                {
                    "topic": "Applications and Case Studies",
                    "subtopics": ["Real-world examples", "Industry use"],
                    "summary": "Practical applications in industry",
                    "importance": "medium",
                    "is_pyq_derived": False,
                    "is_teacher_priority": False,
                    "evidence_references": [],
                    "suitable_for_short": True,
                    "suitable_for_long": False
                }
            ],
            "gaps": ["Advanced derivations may need more source material"],
            "pyq_topics": [],
            "coverage_estimate": 0.75,
            "notes": "MOCK MODE: This is simulated analysis. Add GROQ_API_KEY to .env for real AI analysis."
        })

    def _mock_question_plan(self) -> str:
        plans = []
        types = ["Define", "Explain", "Compare", "Describe", "Discuss", "List"]
        topics = ["Introduction and Overview", "Core Concepts and Theory", "Methods and Algorithms",
                  "Comparisons and Trade-offs", "Applications and Case Studies"]
        marks_pool = [2, 2, 2, 4, 4, 4, 4, 6, 6, 6]
        difficulties = ["easy", "medium", "medium", "medium", "hard", "easy", "medium", "hard", "medium", "easy"]
        for i in range(10):
            plans.append({
                "plan_id": f"plan-{i+1:03d}",
                "topic": topics[i % len(topics)],
                "subtopic": None,
                "question_type": types[i % len(types)],
                "marks": marks_pool[i],
                "difficulty": difficulties[i],
                "answer_depth": "balanced",
                "source_basis": "source-based"
            })
        return json.dumps({
            "chapter_id": "mock-chapter",
            "total_questions": 10,
            "items": plans
        })

    def _mock_qa_generation(self) -> str:
        questions = []
        for i in range(10):
            marks = [2, 2, 2, 4, 4, 4, 4, 6, 6, 6][i]
            if marks <= 2:
                answer = f"[MOCK] This is a concise answer appropriate for {marks} marks. It provides a direct definition or 2-3 key facts about the topic, keeping the response brief and focused on what examiners expect at this marks level."
                points = ["Key definition or term", "One or two supporting facts"]
            elif marks <= 5:
                answer = f"[MOCK] This is a structured answer appropriate for {marks} marks. It begins with an introduction, explains the concept with key points, provides a relevant example, and concludes with significance. The depth matches the marks allocated."
                points = ["Introduction to concept", "Main explanation with details", "Relevant example or formula", "Conclusion/significance"]
            else:
                answer = f"[MOCK] This is a detailed answer appropriate for {marks} marks. It provides a comprehensive explanation with logical steps, includes relevant formulas or derivations, discusses examples, and covers advantages/disadvantages or comparisons where relevant. The structure follows a logical flow expected in university exams."
                points = ["Introduction and context", "Theoretical foundation", "Step-by-step explanation", "Formula or mathematical treatment", "Example or case study", "Comparison or trade-offs", "Conclusion"]
            
            questions.append({
                "plan_id": f"plan-{i+1:03d}",
                "topic": ["Introduction", "Core Concepts", "Methods", "Comparisons", "Applications"][i % 5],
                "question_text": f"[MOCK Q{i+1}] Explain the key aspects of topic {i+1} with appropriate detail for {marks} marks.",
                "marks": marks,
                "difficulty": ["easy", "medium", "hard"][i % 3],
                "question_type": ["Define", "Explain", "Compare", "Describe", "Discuss"][i % 5],
                "answer_text": answer,
                "answer_points": points,
                "formula_example": "F = ma (example formula)" if marks >= 5 else None,
                "diagram_description": None,
                "source_references": ["Mock source material"],
                "confidence": 0.85,
                "origin_type": "source-based"
            })
        return json.dumps({"chapter_id": "mock-chapter", "questions": questions})

    def _mock_micro_notes(self) -> str:
        cards = [
            {
                "card_id": "card-001",
                "chapter_id": "mock-chapter",
                "topic": "Introduction and Overview",
                "card_type": "definition",
                "title": "Core Definition",
                "content": {
                    "definition": "[MOCK] The fundamental definition of this subject covering its key characteristics, scope, and primary purpose in engineering contexts.",
                    "memory_tip": "Remember: scope + characteristics + purpose"
                },
                "importance": "high",
                "source_references": []
            },
            {
                "card_id": "card-002",
                "chapter_id": "mock-chapter",
                "topic": "Core Concepts",
                "card_type": "key_points",
                "title": "Key Principles",
                "content": {
                    "bullets": ["[MOCK] Principle 1: Foundation concept", "[MOCK] Principle 2: Core theorem", "[MOCK] Principle 3: Important rule", "[MOCK] Principle 4: Application guideline"],
                    "memory_tip": "MOCK: Add GROQ_API_KEY for real content"
                },
                "importance": "critical",
                "source_references": []
            },
            {
                "card_id": "card-003",
                "chapter_id": "mock-chapter",
                "topic": "Methods and Algorithms",
                "card_type": "steps",
                "title": "Algorithm Steps",
                "content": {
                    "steps": ["Step 1: Initialize and define inputs", "Step 2: Apply the core algorithm", "Step 3: Validate intermediate results", "Step 4: Compute final output", "Step 5: Interpret and verify"],
                    "memory_tip": "Init → Apply → Validate → Compute → Verify"
                },
                "importance": "high",
                "source_references": []
            },
            {
                "card_id": "card-004",
                "chapter_id": "mock-chapter",
                "topic": "Comparisons",
                "card_type": "comparison",
                "title": "Method A vs Method B",
                "content": {
                    "sections": [
                        {"heading": "Method A", "bullets": ["Advantage 1", "Advantage 2", "Best for: use case A"]},
                        {"heading": "Method B", "bullets": ["Advantage 1", "Advantage 2", "Best for: use case B"]}
                    ],
                    "memory_tip": "A = simple, B = powerful"
                },
                "importance": "medium",
                "source_references": []
            },
            {
                "card_id": "card-005",
                "chapter_id": "mock-chapter",
                "topic": "Formula",
                "card_type": "formula",
                "title": "Important Formula",
                "content": {
                    "formula": "Result = f(Input) where f is the transform function",
                    "bullets": ["Parameter 1: description", "Parameter 2: description", "Valid when: conditions apply"],
                    "memory_tip": "MOCK: This would contain real formulas with real API key"
                },
                "importance": "high",
                "source_references": []
            },
            {
                "card_id": "card-006",
                "chapter_id": "mock-chapter",
                "topic": "Applications",
                "card_type": "concept",
                "title": "Real-World Applications",
                "content": {
                    "bullets": ["Application 1: Industry use case", "Application 2: Research domain", "Application 3: Practical implementation", "Application 4: Engineering context"],
                    "memory_tip": "Industry → Research → Practice → Engineering"
                },
                "importance": "medium",
                "source_references": []
            }
        ]
        return json.dumps({"chapter_id": "mock-chapter", "cards": cards})


groq_client = GroqClient()

