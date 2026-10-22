<div align="center">

# 📊 AI-Powered Financial Insights Chatbot

**An intelligent financial analysis platform combining ultra-fast Groq LLaMA-3.3 LLM reasoning, automated PDF earnings report parsing, and real-time market data extraction.**

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![Streamlit](https://img.shields.io/badge/Streamlit-FF4B4B?style=for-the-badge&logo=streamlit&logoColor=white)](https://streamlit.io)
[![Groq](https://img.shields.io/badge/Groq-LLaMA--3.3--70B-orange?style=for-the-badge&logo=fastapi&logoColor=white)](https://groq.com)
[![PyMuPDF](https://img.shields.io/badge/PyMuPDF-PDF_Parser-success?style=for-the-badge)](https://pymupdf.readthedocs.io/)
[![Yahoo Finance](https://img.shields.io/badge/Yahoo_Finance-Live_Data-purple?style=for-the-badge)](https://finance.yahoo.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

[Features](#-key-features) • [System Architecture](#-system-architecture) • [Getting Started](#-getting-started) • [Project Structure](#-project-structure) • [Roadmap](#-future-roadmap)

</div>

---

## 💡 Overview

Modern financial research requires parsing through dense quarterly earnings reports (10-Q/10-K PDFs), looking up live stock metrics, and answering complex market questions. 

**AI-Powered Financial Insights Chatbot** is a unified dashboard built with **Streamlit** and **Python** that delivers:
1. **Automated Earnings Report Analysis**: Upload any earnings PDF to extract and filter key financial sentences and metrics using `PyMuPDF` and `NLTK`.
2. **Real-Time Market Data**: Query live stock metrics, valuation multiples, and 52-week ranges directly through Yahoo Finance (`yfinance`).
3. **High-Speed Financial LLM**: Query market strategies and company fundamentals powered by Groq's low-latency inference engine running `llama-3.3-70b-versatile`.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    User([User / Analyst]) --> UI[Streamlit Interactive Frontend]

    subgraph Operations["Processing Pipelines"]
        UI -->|Mode 1: PDF Document| PDFParser[PyMuPDF Engine]
        PDFParser --> NLPTokenizer[NLTK Sentence & Keyword Tokenizer]
        NLPTokenizer --> ExtractedInsights[Financial Insights View]

        UI -->|Mode 2: Ticker Lookup| YFinanceClient[yfinance API Client]
        YFinanceClient --> StockMetrics["Live Metrics (P/E, Market Cap, 52W Range)"]

        UI -->|Mode 3: Conversational AI| GroqClient[Groq Cloud API]
        GroqClient --> LLM["LLaMA-3.3-70B Versatile Model"]
    end

    ExtractedInsights --> Display[Analyst Dashboard]
    StockMetrics --> Display
    LLM --> Display
```

---

## ✨ Key Features

- **📄 Document Parsing (PDF Mode)**:
  - Scans multi-page corporate PDFs without third-party web dependencies.
  - Automatically filters sentences containing key financial health signals: *Revenue, EBITDA, Gross Margins, Net Income, Liabilities, Cash Flow, Assets, and Dividends*.
- **🌐 Real-Time Stock Analytics (Live Data Mode)**:
  - Instant ticker lookup (e.g., `AAPL`, `NVDA`, `TSLA`, `MSFT`).
  - Summarizes current price, market capitalization, trailing P/E ratio, and 52-week high/low bands.
- **⚡ Ultra-Fast Conversational Chatbot (Chatbot Mode)**:
  - Backed by Groq's Tensor Streaming Processor (TSP) cloud for near-instant responses.
  - Capable of explaining balance sheet line items, market trends, and investment concepts.

---

## 📁 Project Structure

```bash
AI-Powered_Financial_Insights_Chatbot/
├── .env.example             # Template for API keys
├── .gitignore                # Production git ignore configuration
├── requirements.txt          # Python dependencies
├── README.md                 # Project documentation
└── src/
    ├── main.py               # Streamlit application UI & navigation
    ├── chatbot.py            # Groq API integration (LLaMA-3.3-70b)
    ├── financial_api.py      # yfinance data fetching logic
    └── pdf_processor.py      # PyMuPDF text & financial keyword extraction
```

---

## 🚀 Getting Started

### Prerequisites
- Python 3.10 or higher
- A free [Groq Cloud API Key](https://console.groq.com/keys)

### 1. Clone the Repository
```bash
git clone https://github.com/deekshi07/AI-Powered_Financial_Insights_Chatbot.git
cd AI-Powered_Financial_Insights_Chatbot
```

### 2. Create and Activate a Virtual Environment
```bash
# macOS/Linux
python3 -m venv env
source env/bin/activate

# Windows (Command Prompt / PowerShell)
python -m venv env
.\env\Scripts\activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Open `.env` and paste your Groq API key:
```env
GROQ_API_KEY=gsk_your_actual_key_here
```

### 5. Launch the Streamlit App
```bash
streamlit run src/main.py
```
The application will open in your browser at `http://localhost:8501`.

---

## 🛠️ Technology Stack

| Component | Technology | Description |
| :--- | :--- | :--- |
| **User Interface** | [Streamlit](https://streamlit.io/) | Interactive, responsive web dashboard |
| **Language Model** | [Groq LLaMA 3.3](https://groq.com/) | 70B parameter conversational model with high-throughput inference |
| **PDF Extraction** | [PyMuPDF (fitz)](https://pymupdf.readthedocs.io/) | High-performance PDF document reader |
| **NLP & Tokenization**| [NLTK](https://www.nltk.org/) | Sentence boundary detection & text tokenization |
| **Market Data** | [yfinance](https://pypi.org/project/yfinance/) | Live ticker metadata and fundamental statistics |

---

## 🔮 Future Roadmap

- [ ] **Vector Database & RAG**: Integrate ChromaDB / FAISS for semantic question-answering over uploaded 10-K filings.
- [ ] **Interactive Visualizations**: Add Plotly candlestick price charts and volume heatmaps in Live Data Mode.
- [ ] **Multi-Document Comparison**: Side-by-side quarterly performance comparison between competitor companies.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
