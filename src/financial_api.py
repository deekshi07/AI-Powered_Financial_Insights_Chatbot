from datetime import UTC, datetime
from functools import lru_cache
from math import isfinite
import re
from time import time

import yfinance as yf

SYMBOL = re.compile(r"^[A-Z0-9][A-Z0-9.^=-]{0,14}$")


def number(value):
    return float(value) if isinstance(value, (int, float)) and isfinite(value) else None


@lru_cache(maxsize=96)
def market_snapshot(symbol: str, cache_slot: int) -> dict:
    stock = yf.Ticker(symbol)
    history = stock.history(period="1mo", interval="1d", auto_adjust=False, timeout=8, raise_errors=True)
    if history.empty or "Close" not in history:
        raise LookupError("No recent daily prices were available for this ticker.")
    series = [
        {"date": index.date().isoformat(), "close": close}
        for index, value in history["Close"].items()
        if (close := number(value)) is not None
    ]
    if not series:
        raise LookupError("No recent daily prices were available for this ticker.")

    try:
        info = stock.get_info()
    except Exception:
        info = {}
    metadata = stock.history_metadata
    currency = info.get("currency") or metadata.get("currency")
    return {
        "symbol": symbol,
        "name": info.get("longName") or metadata.get("longName") or symbol,
        "currency": currency,
        "asOf": series[-1]["date"],
        "retrievedAt": datetime.now(UTC).isoformat(),
        "price": series[-1]["close"],
        "marketCap": number(info.get("marketCap")),
        "trailingPE": number(info.get("trailingPE")),
        "yearHigh": number(info.get("fiftyTwoWeekHigh")),
        "yearLow": number(info.get("fiftyTwoWeekLow")),
        "series": series,
    }


def fetch_financial_data(symbol: str) -> dict:
    symbol = symbol.strip().upper()
    if not SYMBOL.fullmatch(symbol):
        raise ValueError("Enter a valid ticker such as MSFT or AAPL.")
    return market_snapshot(symbol, int(time() // 600))
