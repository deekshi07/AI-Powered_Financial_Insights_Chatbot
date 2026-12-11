from typing import Literal

from pydantic import BaseModel, Field, field_validator

from .research_rules import MAX_QUESTION_CHARS, MAX_REPORT_CHARS


class Section(BaseModel):
    id: str = Field(min_length=1, max_length=80, pattern=r"^[a-zA-Z0-9-]+$")
    label: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=1800)


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=MAX_QUESTION_CHARS)
    sections: list[Section] = Field(min_length=1)
    use_groq: bool = False

    @field_validator("question")
    @classmethod
    def clean_question(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Enter a question.")
        return value

    @field_validator("sections")
    @classmethod
    def unique_sections(cls, sections: list[Section]) -> list[Section]:
        if sum(len(section.text) for section in sections) > MAX_REPORT_CHARS:
            raise ValueError("Choose a shorter report so its full text can be searched.")
        if len({section.id for section in sections}) != len(sections):
            raise ValueError("Source IDs must be unique.")
        return sections


class AnswerPart(BaseModel):
    title: str
    text: str
    citations: list[str]


class Answer(BaseModel):
    text: str
    evidence: list[Section]
    mode: Literal["extractive", "groq"] = "extractive"
    parts: list[AnswerPart] = Field(default_factory=list)
    review: bool = False
