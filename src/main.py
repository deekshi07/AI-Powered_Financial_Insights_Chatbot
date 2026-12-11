import json
from pathlib import Path

import streamlit as st
from dotenv import load_dotenv

from src.chatbot import answer_question, groq_enabled
from src.financial_api import fetch_financial_data
from src.models import Question
from src.research_rules import MAX_QUESTION_CHARS
from src.pdf_processor import parse_report

load_dotenv()
st.set_page_config(page_title="Financial Insights", layout="wide")
st.title("Financial Insights")
sample = json.loads(Path(__file__).with_name("sample_report.json").read_text(encoding="utf-8"))
report_tab, market_tab = st.tabs(["Earnings research", "Market lookup"])

with report_tab:
    report = sample
    upload = st.file_uploader("Choose a text-based PDF", type="pdf")
    if upload:
        try:
            report = parse_report(upload.getvalue(), upload.name)
        except ValueError as error:
            st.error(str(error))
            st.stop()
    st.subheader(report["title"])
    if report.get("sourceUrl"):
        st.link_button("Original earnings release", report["sourceUrl"])
    question = st.text_area("Ask about the report", max_chars=MAX_QUESTION_CHARS)
    use_groq = st.checkbox("Allow Groq to summarize relevant excerpts", disabled=not groq_enabled())
    if question.strip():
        result = answer_question(Question(question=question, sections=report["sections"], use_groq=use_groq))
        st.text(result.text)
        sources = {source.id: source for source in result.evidence}
        if result.parts:
            for part in result.parts:
                with st.expander(part.title, expanded=not result.review):
                    st.text(part.text)
                    if not result.review:
                        st.caption(", ".join(dict.fromkeys(sources[name].label for name in part.citations)))
        else:
            for source in result.evidence:
                with st.expander(source.label):
                    st.text(source.text)

with market_tab:
    symbol = st.text_input("Ticker", "MSFT")
    if st.button("Look up ticker"):
        try:
            quote = fetch_financial_data(symbol)
            st.subheader(quote["name"])
            st.metric("Latest daily close", f'{quote["price"]:,.2f} {quote["currency"] or ""}')
            st.caption(f'Yahoo Finance · {quote["asOf"]}')
            st.line_chart(quote["series"], x="date", y="close")
        except Exception:
            st.error("Market data could not be loaded. Check the ticker or try again.")
