import re

from .models import Answer, AnswerPart, Section
from .research_rules import RULES

STOP_WORDS = set(RULES["stopWords"].split())
OVERVIEW = re.compile(RULES["overview"], re.I)
ADVICE = re.compile(
    r"\b(should i (buy|sell|invest|hold)|price target|recommend (a|an|buy|sell)|will (the )?(stock|price) (rise|fall|go))\b",
    re.I,
)
TOPICS = [(title, re.compile(rf"\b(?:{pattern})\b", re.I)) for title, pattern in RULES["topics"]]
PAGES = re.compile(r"\bpages?\s+(\d+)(?:\s*[-–]\s*(\d+))?\b", re.I)
PART_SEPARATOR = re.compile(r"[?;\n]+|\s+and\s+(?=what|how|why|when|where|who|give|list|show)\b", re.I)
VALUES_LINE = re.compile(r"^[\s$€£₹¥\d.,()%+−–-]+$")
YEARS = re.compile(r"\b(?:(?:FY\s*)?(?:19|20)\d{2}|FY\s*\d{2})\b", re.I)


def explicit_years(text: str) -> set[str]:
    years = set()
    for match in YEARS.finditer(text):
        value = re.sub(r"(?i)^FY\s*", "", match.group())
        years.add(value if len(value) == 4 else f"20{value}")
    return years


def word_stem(word: str) -> str:
    if len(word) > 5 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 4 and not word.endswith(("ss", "us", "is")):
        word = word.removesuffix("s")
    if len(word) > 5:
        word = re.sub(r"(?:ing|ed)$", "", word)
    return word.removesuffix("e") if len(word) >= 4 else word


def searchable_words(text: str) -> set[str]:
    tokens = set(re.findall(r"[a-z0-9]+", YEARS.sub("", text).lower())) - STOP_WORDS
    return {word_stem(word) for word in tokens}


def topics_in(text: str):
    matches = [
        (match.start(), match.end(), title, match.group())
        for title, pattern in TOPICS for match in pattern.finditer(text)
    ]
    matches.sort(key=lambda match: (match[0], -match[1]))
    seen = set()
    result = []
    end = 0
    for start, stop, title, term in matches:
        if start >= end and title not in seen:
            result.append((start, stop, title, term))
            seen.add(title)
            end = stop
    return result


def question_parts(question: str) -> list[str]:
    parts = []
    for query in (piece.strip() for piece in PART_SEPARATOR.split(question)):
        if not query:
            continue
        hits = topics_in(query)
        if len(hits) < 2 or ADVICE.search(query):
            parts.append(query)
            continue

        separators = [0]
        for previous, current in zip(hits, hits[1:]):
            join = re.search(r",\s*(?:and\s+)?|\band\s+|\bor\s+", query[previous[1]:current[0]], re.I)
            if join:
                separators.append(previous[1] + join.end())
        if len(separators) == 1:
            parts.append(query)
            continue
        years = explicit_years(query)
        shared_year = next(iter(years)) if len(years) == 1 else ""
        for start, stop in zip(separators, separators[1:] + [len(query)]):
            part = query[start:stop].strip().rstrip(",")
            parts.append(f"{part} {shared_year}" if shared_year and not explicit_years(part) else part)
    return parts


def source_rows(section: Section):
    rows = [row.strip() for row in re.split(r"[\n;]+|(?<=[.!?])\s+(?=[A-Z])", section.text) if row.strip()]
    period_header = ""
    index = 0
    while index < len(rows):
        row = rows[index]
        index += 1
        if len(row) < 140 and len(explicit_years(row)) >= 2 and not topics_in(row):
            period_header = row
            continue
        while index < len(rows) and VALUES_LINE.fullmatch(rows[index]):
            row += " " + rows[index]
            index += 1
        yield row, period_header


def scoped_sources(question: str, sections: list[Section]) -> list[Section]:
    pages = PAGES.search(question)
    if not pages:
        return sections
    start, end = int(pages[1]), int(pages[2] or pages[1])
    return [
        source for source in sections
        if (page := re.fullmatch(r"Page (\d+)", source.label, re.I)) and start <= int(page[1]) <= end
    ]


def review(sections: list[Section]) -> Answer:
    if not sections:
        return Answer(text=RULES["noMatch"], evidence=[])
    by_page: dict[str, list[Section]] = {}
    for section in sections:
        by_page.setdefault(section.label, []).append(section)
    return Answer(
        text="Open each section to read the full searchable text.",
        evidence=sections,
        review=True,
        parts=[AnswerPart(
            title=title,
            text="\n\n".join(section.text for section in entries),
            citations=[section.id for section in entries],
        ) for title, entries in sorted(by_page.items(), key=lambda item: int(item[0].split()[-1]) if re.fullmatch(r"Page \d+", item[0]) else 0)],
    )


def wants_review(question: str) -> bool:
    return not ADVICE.search(question) and bool(
        (OVERVIEW.search(question) and not topics_in(question)) or (PAGES.search(question) and not searchable_words(PAGES.sub("", question)))
    )


def match_part(question: str, sections: list[Section]) -> tuple[AnswerPart, list[Section]]:
    if ADVICE.search(question):
        return AnswerPart(title=question, text=RULES["advice"], citations=[]), []
    if wants_review(question):
        result = review(sections)
        text = "\n\n".join(f"{part.title}\n{part.text}" for part in result.parts)
        return AnswerPart(
            title=question, text=text or result.text, citations=[source.id for source in result.evidence]
        ), result.evidence
    hits = topics_in(question)
    primary = hits[0][2] if hits else None
    query = PAGES.sub("", question)
    if hits:
        query = query.replace(hits[0][3], "", 1)
    words = searchable_words(query)
    years = explicit_years(question)
    matches = []

    for index, section in enumerate(sections):
        full_text = f"{section.label} {section.text}"
        if not (words <= searchable_words(full_text) and years <= explicit_years(full_text)):
            continue
        for row, period_header in source_rows(section):
            row_topics = {hit[2] for hit in topics_in(row)}
            if primary and primary not in row_topics and not (
                primary == "Cash flow" and row_topics & {"Operating cash flow", "Free cash flow"}
            ):
                continue
            overlap = len(words & searchable_words(row))
            if not primary and not overlap:
                continue
            year_matches = len(years & explicit_years(f"{row} {period_header}"))
            numeric = bool(re.search(r"\d", row))
            score = (5 if primary else 0) + overlap * 3 + year_matches * 4 + (2 if numeric else 0)
            matches.append((score, index, section, f"{period_header}\n{row}" if period_header and numeric else row))

    matches.sort(key=lambda match: (-match[0], match[1]))
    selected = {}
    threshold = matches[0][0] - 1 if matches else 0
    for match in matches:
        if match[0] < threshold:
            break
        selected.setdefault(match[3], match[2])

    evidence = list({section.id: section for section in selected.values()}.values())
    return AnswerPart(
        title=question,
        text="\n\n".join(selected) if selected else RULES["noMatch"],
        citations=[section.id for section in evidence],
    ), evidence


def find_answer(question: str, sections: list[Section]) -> Answer:
    questions = question_parts(question)
    if len(questions) <= 1 and wants_review(question):
        return review(scoped_sources(question, sections))

    matches = [match_part(part, scoped_sources(part, sections)) for part in questions]
    evidence = list({section.id: section for _, sources in matches for section in sources}.values())
    if len(matches) > 1:
        return Answer(text="Answers by question", evidence=evidence, parts=[part for part, _ in matches])
    return Answer(text=matches[0][0].text if matches else RULES["noMatch"], evidence=evidence)
