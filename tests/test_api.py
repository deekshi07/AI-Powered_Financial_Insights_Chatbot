import json
import os
from pathlib import Path
import unittest
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient
import pymupdf

from src.api import app
from src.chatbot import answer_question
from src.financial_evidence import has_financial_evidence
from src.models import Question


SAMPLE = json.loads((Path(__file__).parents[1] / "src" / "sample_report.json").read_text(encoding="utf-8"))


class ResearchTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_archived_cash_flow_answer_cites_the_statement(self):
        response = self.client.post("/api/ask", json={
            "question": "What was operating cash flow?",
            "sections": SAMPLE["sections"],
        })
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["mode"], "extractive")
        self.assertEqual([source["id"] for source in data["evidence"]], ["cash-flow"])
        self.assertIn("$42.647 billion", data["text"])

    def test_unknown_question_returns_no_evidence(self):
        answer = answer_question(Question(question="Who won Wimbledon?", sections=SAMPLE["sections"]))
        self.assertEqual(answer.evidence, [])
        self.assertIn("find evidence", answer.text)

    def test_pdf_upload_keeps_page_labels(self):
        with pymupdf.open() as document:
            document.new_page().insert_text((72, 90), "Operating expenses totaled $12 million.")
            document.new_page().insert_text((72, 90), "Quarterly cash flow was $18 million.")
            pdf = document.tobytes()
        response = self.client.post("/api/reports", content=pdf, headers={
            "Content-Type": "application/pdf",
            "X-Report-Name": "Sample%20earnings.pdf",
        })
        self.assertEqual(response.status_code, 200)
        report = response.json()
        self.assertEqual(report["title"], "Sample earnings")
        self.assertEqual(report["pages"], 2)
        self.assertEqual(report["sections"][1]["label"], "Page 2")
        answer = self.client.post("/api/ask", json={"question": "What was cash flow?", "sections": report["sections"]})
        self.assertEqual(answer.json()["evidence"][0]["id"], "p2-1")

    def test_upload_rejects_a_readable_nonfinancial_pdf(self):
        with pymupdf.open() as document:
            document.new_page().insert_text((72, 90), "Revenue operations team managed 15 onboarding projects in 2025.")
            pdf = document.tobytes()
        response = self.client.post("/api/reports", content=pdf, headers={"Content-Type": "application/pdf"})
        self.assertEqual(response.status_code, 422)
        self.assertIn("No clear financial figures", response.json()["detail"])

    def test_mixed_pdf_prioritizes_financial_excerpts(self):
        with pymupdf.open() as document:
            document.new_page().insert_text((72, 90), "Team agenda for the October meeting.")
            document.new_page().insert_text((72, 90), "Cash flow from operations was $42 million.")
            pdf = document.tobytes()
        response = self.client.post("/api/reports", content=pdf, headers={"Content-Type": "application/pdf"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["sections"][0]["label"], "Page 2")

    def test_direct_ask_rejects_nonfinancial_excerpts_before_groq(self):
        with patch("src.chatbot.summarize_with_groq") as groq:
            response = self.client.post("/api/ask", json={
                "question": "What was revenue in 2025?",
                "sections": [{"id": "p1-1", "label": "Page 1", "text": "The meeting started at 9:30."}],
                "use_groq": True,
            })
        self.assertEqual(response.status_code, 422)
        groq.assert_not_called()

    def test_shared_financial_evidence_cases(self):
        fixtures = Path(__file__).with_name("financial_evidence_cases.json").read_text(encoding="utf-8")
        for case in json.loads(fixtures):
            with self.subTest(case=case["title"]):
                self.assertEqual(has_financial_evidence(case["text"]), case["expected"])

    def test_invalid_pdf_and_duplicate_source_ids_are_rejected(self):
        response = self.client.post("/api/reports", content=b"invalid PDF", headers={"Content-Type": "application/pdf"})
        self.assertEqual(response.status_code, 422)
        ids = [SAMPLE["sections"][0]] * 2
        self.assertEqual(self.client.post("/api/ask", json={"question": "Revenue?", "sections": ids}).status_code, 422)

    def test_unavailable_groq_returns_evidence(self):
        payload = Question(question="How did Azure perform?", sections=SAMPLE["sections"], use_groq=True)
        with patch("src.chatbot.summarize_with_groq", return_value=None):
            result = answer_question(payload)
        self.assertEqual(result.mode, "extractive")
        self.assertEqual(result.evidence[0].id, "cloud")

    def test_groq_rejects_invented_figures_and_accepts_cited_figures(self):
        payload = Question(question="How did Azure perform?", sections=SAMPLE["sections"], use_groq=True)
        response = Mock()
        with patch.dict(os.environ, {"GROQ_API_KEY": "unit-test-key"}), patch("src.chatbot.httpx.post", return_value=response):
            response.json.return_value = {"choices": [{"message": {"content": json.dumps({
                "answer": "Azure and other cloud services revenue rose 39%.", "citations": ["cloud"],
            })}}]}
            verified = answer_question(payload)
            self.assertEqual(verified.mode, "groq")
            self.assertEqual(verified.evidence[0].id, "cloud")
            response.json.return_value = {"choices": [{"message": {"content": json.dumps({
                "answer": "Azure and other cloud services revenue rose 90%.", "citations": ["cloud"],
            })}}]}
            self.assertEqual(answer_question(payload).mode, "extractive")

    def test_market_provider_error_is_actionable(self):
        self.assertEqual(self.client.get("/api/market/!").status_code, 400)
        with patch("src.api.fetch_financial_data", side_effect=RuntimeError("private provider details")):
            response = self.client.get("/api/market/MSFT")
        self.assertEqual(response.status_code, 502)
        self.assertNotIn("private provider details", response.text)


if __name__ == "__main__":
    unittest.main()
