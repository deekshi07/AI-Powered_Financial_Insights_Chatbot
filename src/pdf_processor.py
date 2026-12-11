import hashlib
import re

import pymupdf

from .financial_evidence import NO_FINANCIAL_EVIDENCE, has_financial_evidence
from .models import Section
from .research_rules import MAX_REPORT_CHARS

MAX_UPLOAD = 8 * 1024 * 1024
MAX_PAGES = 40


def page_sections(text: str, page: int):
    lines = [re.sub(r"[^\S\r\n]+", " ", line).strip() for line in text.splitlines()]
    rest = "\n".join(line for line in lines if line)
    part = 1
    while rest:
        length = len(rest)
        if length > 1600:
            line_break = rest.rfind("\n", 500, 1601)
            word_break = rest.rfind(" ", 500, 1601)
            length = line_break if line_break > 0 else word_break if word_break > 0 else 1600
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
    total_chars = 0
    readable_pages = 0
    try:
        with pymupdf.open(stream=raw, filetype="pdf") as document:
            if document.needs_pass:
                raise ValueError("Upload an unlocked copy of this PDF.")
            pages = len(document)
            if not 1 <= pages <= MAX_PAGES:
                raise ValueError("Choose a PDF with 1–40 pages.")
            for index, page in enumerate(document, 1):
                has_text = False
                for section in page_sections(page.get_text(sort=True), index):
                    has_text = True
                    total_chars += len(section.text)
                    if total_chars > MAX_REPORT_CHARS:
                        raise ValueError("Choose a shorter report so its full text can be searched.")
                    bucket = financial if has_financial_evidence(section.text) else context
                    bucket.append(section)
                readable_pages += int(has_text)
    except (pymupdf.FileDataError, RuntimeError):
        raise ValueError("This PDF could not be opened.") from None

    if not readable_pages:
        raise ValueError("This PDF has no selectable text. Try a text-based copy.")
    if not financial:
        raise ValueError(NO_FINANCIAL_EVIDENCE)
    sections = financial + context

    title = filename.replace("\\", "/").split("/")[-1]
    if title.lower().endswith(".pdf"):
        title = title[:-4]
    title = re.sub(r"\s+", " ", title).strip()[:100] or "Uploaded report"
    return {
        "id": hashlib.sha256(raw).hexdigest()[:20],
        "title": title,
        "pages": pages,
        "readablePages": readable_pages,
        "sections": [section.model_dump() for section in sections],
    }
