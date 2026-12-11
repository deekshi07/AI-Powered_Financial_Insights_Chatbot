from typing import Literal

from pydantic import BaseModel, Field, field_validator


class Section(BaseModel):
    id: str = Field(min_length=1, max_length=80, pattern=r"^[a-zA-Z0-9-]+$")
    label: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=1800)


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=400)
    sections: list[Section] = Field(min_length=1, max_length=96)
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
        if len({section.id for section in sections}) != len(sections):
            raise ValueError("Source IDs must be unique.")
        return sections


class Answer(BaseModel):
    text: str
    evidence: list[Section]
    mode: Literal["extractive", "groq"] = "extractive"
