import hashlib
import re

import pymupdf

from .financial_evidence import NO_FINANCIAL_EVIDENCE, has_financial_evidence
from .models import Section

MAX_UPLOAD = 8 * 1024 * 1024
MAX_PAGES = 40
MAX_SECTIONS = 96


def page_sections(text: str, page: int):
    rest = re.sub(r"\s+", " ", text).strip()
    part = 1
    while rest:
        length = rest.rfind(" ", 500, 1600) if len(rest) > 1600 else len(rest)
        length = length if length > 0 else 1600
        yield Section(id=f"p{page}-{part}", label=f"Page {page}", text=rest[:length])
        rest = rest[length:].lstrip()
        part += 1


def parse_report(raw: bytes, filename: str) -> dict:
    if len(raw) > MAX_UPLOAD:
        raise ValueError("Choose a PDF under 8 MB.")
    if not raw[:1024].lstrip().startswith(b"%PDF-"):
        raise ValueError("Choose a valid PDF file.")

    financial: list[Section] = []
    context: list[Section] = []
    total_sections = 0
    try:
        with pymupdf.open(stream=raw, filetype="pdf") as document:
            if document.needs_pass:
                raise ValueError("Upload an unlocked copy of this PDF.")
            pages = len(document)
            if not 1 <= pages <= MAX_PAGES:
                raise ValueError("Choose a PDF with 1–40 pages.")
            for index, page in enumerate(document, 1):
                for section in page_sections(page.get_text(sort=True), index):
                    total_sections += 1
                    bucket = financial if has_financial_evidence(section.text) else context
                    if len(bucket) < MAX_SECTIONS:
                        bucket.append(section)
    except (pymupdf.FileDataError, RuntimeError):
        raise ValueError("This PDF could not be opened.") from None

    if not total_sections:
        raise ValueError("This PDF has no selectable text. Try a text-based copy.")
    if not financial:
        raise ValueError(NO_FINANCIAL_EVIDENCE)
    sections = (financial + context)[:MAX_SECTIONS]

    title = filename.replace("\\", "/").split("/")[-1]
    if title.lower().endswith(".pdf"):
        title = title[:-4]
    title = re.sub(r"\s+", " ", title).strip()[:100] or "Uploaded report"
    return {
        "id": hashlib.sha256(raw).hexdigest()[:20],
        "title": title,
        "pages": pages,
        "limited": total_sections > MAX_SECTIONS,
        "sections": [section.model_dump() for section in sections],
    }
