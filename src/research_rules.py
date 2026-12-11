import json
from pathlib import Path

RULES = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))
MAX_QUESTION_CHARS = RULES["maxQuestionChars"]
MAX_REPORT_CHARS = RULES["maxReportChars"]
