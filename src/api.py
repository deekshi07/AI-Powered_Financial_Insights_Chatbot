from pathlib import Path
from urllib.parse import unquote

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles

from .chatbot import answer_question, groq_enabled
from .financial_api import fetch_financial_data
from .models import Answer, Question
from .pdf_processor import MAX_UPLOAD, parse_report

load_dotenv()
app = FastAPI(title="Financial Insights API", version="1.0.0")


@app.get("/api/status")
def status():
    return {"available": True, "groq": groq_enabled(), "market": True}


@app.post("/api/reports")
async def upload_report(request: Request):
    if request.headers.get("content-type", "").split(";")[0] != "application/pdf":
        raise HTTPException(415, "Send a PDF file.")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > MAX_UPLOAD:
            raise HTTPException(413, "Choose a PDF under 8 MB.")
        data.extend(chunk)
    name = unquote(request.headers.get("x-report-name", "Uploaded report")[:400])
    try:
        return await run_in_threadpool(parse_report, bytes(data), name)
    except ValueError as error:
        raise HTTPException(422, str(error)) from None


@app.post("/api/ask", response_model=Answer)
def ask(payload: Question):
    try:
        return answer_question(payload)
    except ValueError as error:
        raise HTTPException(422, str(error)) from None


@app.get("/api/market/{symbol}")
def market(symbol: str):
    try:
        return fetch_financial_data(symbol)
    except ValueError as error:
        raise HTTPException(400, str(error)) from None
    except LookupError as error:
        raise HTTPException(404, str(error)) from None
    except Exception:
        raise HTTPException(502, "The market data provider is temporarily unavailable.") from None


web_dist = Path(__file__).resolve().parents[1] / "web" / "dist"
if web_dist.is_dir():
    app.mount("/", StaticFiles(directory=web_dist, html=True), name="web")
