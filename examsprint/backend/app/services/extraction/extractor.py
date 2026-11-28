"""Document text extraction service."""
import logging
import re
from pathlib import Path
from typing import Optional, Tuple

logger = logging.getLogger(__name__)


def extract_text(file_path: str, file_type: str) -> Tuple[str, int, dict]:
    """
    Extract text from a file. Returns (text, page_count, metadata).
    file_type: pdf, pptx, docx, txt, ppt
    """
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"File not found: {file_path}")

    ext = file_type.lower().lstrip(".")
    
    if ext == "pdf":
        return _extract_pdf(path)
    elif ext in ("pptx", "ppt"):
        return _extract_pptx(path)
    elif ext in ("docx", "doc"):
        return _extract_docx(path)
    elif ext == "txt":
        return _extract_txt(path)
    else:
        raise ValueError(f"Unsupported file type: {ext}")


def _extract_pdf(path: Path) -> Tuple[str, int, dict]:
    try:
        import fitz  # PyMuPDF
        doc = fitz.open(str(path))
        pages = []
        for i, page in enumerate(doc):
            text = page.get_text("text")
            if text.strip():
                pages.append(f"[Page {i+1}]\n{text.strip()}")
        doc.close()
        combined = "\n\n".join(pages)
        combined = _clean_text(combined)
        return combined, len(doc) if hasattr(doc, '__len__') else len(pages), {"source_type": "pdf"}
    except ImportError:
        logger.warning("PyMuPDF not installed, using text fallback for PDF")
        return f"[PDF extraction unavailable - install PyMuPDF]\nFile: {path.name}", 0, {}
    except Exception as e:
        logger.error(f"PDF extraction error: {e}")
        return f"[PDF extraction failed: {str(e)}]", 0, {"error": str(e)}


def _extract_pptx(path: Path) -> Tuple[str, int, dict]:
    try:
        from pptx import Presentation
        prs = Presentation(str(path))
        slides = []
        for i, slide in enumerate(prs.slides):
            texts = []
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text.strip():
                    texts.append(shape.text.strip())
            if texts:
                slides.append(f"[Slide {i+1}]\n" + "\n".join(texts))
        combined = "\n\n".join(slides)
        combined = _clean_text(combined)
        return combined, len(prs.slides), {"source_type": "pptx"}
    except ImportError:
        return f"[PPTX extraction unavailable - install python-pptx]\nFile: {path.name}", 0, {}
    except Exception as e:
        logger.error(f"PPTX extraction error: {e}")
        return f"[PPTX extraction failed: {str(e)}]", 0, {"error": str(e)}


def _extract_docx(path: Path) -> Tuple[str, int, dict]:
    try:
        from docx import Document
        doc = Document(str(path))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        combined = "\n\n".join(paragraphs)
        combined = _clean_text(combined)
        return combined, len(paragraphs), {"source_type": "docx"}
    except ImportError:
        return f"[DOCX extraction unavailable - install python-docx]\nFile: {path.name}", 0, {}
    except Exception as e:
        logger.error(f"DOCX extraction error: {e}")
        return f"[DOCX extraction failed: {str(e)}]", 0, {"error": str(e)}


def _extract_txt(path: Path) -> Tuple[str, int, dict]:
    try:
        with open(str(path), 'r', encoding='utf-8', errors='replace') as f:
            text = f.read()
        lines = text.strip().split('\n')
        return _clean_text(text), len(lines), {"source_type": "txt"}
    except Exception as e:
        return f"[TXT extraction failed: {str(e)}]", 0, {"error": str(e)}


def _clean_text(text: str) -> str:
    """Clean and normalize extracted text."""
    # Remove excessive whitespace
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r' {2,}', ' ', text)
    # Remove null bytes and control chars
    text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', text)
    return text.strip()


def truncate_for_llm(text: str, max_chars: int = 12000) -> str:
    """Truncate text for LLM context, preserving beginning and key content."""
    if len(text) <= max_chars:
        return text
    half = max_chars // 2
    return text[:half] + "\n\n[... content truncated for processing ...]\n\n" + text[-half:]

