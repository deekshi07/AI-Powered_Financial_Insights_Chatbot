# Financial Insights

A financial research workspace for exploring earnings releases and asking questions you can verify against the report. The sample uses [Microsoft’s FY2025 Q4 earnings release](https://www.microsoft.com/en-us/Investor/earnings/FY-2025-Q4/press-release-webcast).

**[Try the browser demo](https://deekshi07.github.io/AI-Powered_Financial_Insights_Chatbot/)**

- Explore reported quarterly metrics and segment revenue.
- Upload a text-based financial PDF and search every readable page. You can ask several questions on separate lines, ask for a specific page or range, or review the full report section by section. The app checks for financial figures before enabling search or Q&A.
- With the Python service running, look up ticker fundamentals and recent daily closing prices from Yahoo Finance. The market view labels the trading date and handles missing fields.
- Configure a server-side Groq key to enable optional, grounded summaries. Users choose whether to send matched excerpts to Groq.

## Run locally

Use Python 3.12 and Node.js 22. Run the API and web app in separate terminals.

```bash
python -m venv .venv
# Activate the virtual environment for your shell.
python -m pip install -r requirements.txt
python -m uvicorn src.api:app --reload
```

```bash
cd web
npm ci
npm run dev
```

Vite forwards API requests to port 8000. FastAPI also serves `web/dist` when that directory exists at startup, so you can run `npm run build` in `web` and serve the built app and API together. API docs are available at `/docs`.

To enable Groq, copy `.env.example` to `.env` and configure `GROQ_API_KEY`. The key is read by Python. The optional Streamlit entry point still works with `pip install -r requirements-streamlit.txt` and `python -m streamlit run src/main.py`.

## Hosting and data

GitHub Pages publishes the browser demo from `main`. It bundles text extraction and excerpt search so visitors can try reports and PDFs with no account or API key. PDFs selected in the demo stay in the tab. The Pages build excludes market lookup and Groq because those features use FastAPI.

Both versions look for financial labels paired with figures, such as revenue with a currency amount or a labeled line in a financial table. They reject readable PDFs without clear financial evidence and ask for a searchable copy when text cannot be read. The Python API limits uploads to 8 MB, 40 pages, and 1.5 million extracted characters. It keeps readable text and page citations across the entire accepted report. Pages with no selectable text are identified in the workspace. It sends selected excerpts to Groq only when the user enables summaries. The report dashboard identifies the archived source and does not present it as a live quote.

## Checks

```bash
python -m unittest discover -s tests
cd web
npm test
npm run build
```
