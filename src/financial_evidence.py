import json
from pathlib import Path
import re

_rules = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))
NO_FINANCIAL_EVIDENCE = _rules["rejection"]
_LABEL = re.compile(_rules["label"], re.I)
_AMOUNT = re.compile(_rules["amount"], re.I)
_TABLE_HEADING = re.compile(_rules["tableHeading"], re.I)
_TABLE_NUMBER = re.compile(_rules["tableNumber"])
_PLAIN_NUMBER = re.compile(_rules["plainNumber"])
_UNIT_HEADER = re.compile(_rules["unitHeader"], re.I)
_CURRENCY_ABBREVIATION = re.compile(r"\bRs\.(?=\s*\d)", re.I)
_CLAUSE_END = re.compile(r"[.!?](?=\s|$)")


def has_financial_evidence(text: str) -> bool:
    has_table_heading = bool(_TABLE_HEADING.search(text))
    has_unit_header = bool(_UNIT_HEADER.search(text))
    for clause in _CLAUSE_END.split(_CURRENCY_ABBREVIATION.sub("Rs ", text)):
        for label in _LABEL.finditer(clause):
            before = clause[max(0, label.start() - 80):label.start()]
            after = clause[label.end():label.end() + 80]
            if _AMOUNT.search(before) or _AMOUNT.search(after):
                return True
            if has_table_heading and _TABLE_NUMBER.search(after):
                return True
            if has_unit_header and any(
                not re.fullmatch(r"(?:19|20)\d{2}", number)
                for number in _PLAIN_NUMBER.findall(after)
            ):
                return True
    return False
