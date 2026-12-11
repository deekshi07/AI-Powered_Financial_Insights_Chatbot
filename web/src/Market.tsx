import { useState, type FormEvent } from 'react';
import { ArrowRight, LoaderCircle, Search, TrendingUp } from 'lucide-react';
import { fetchQuote } from './service';
import type { Quote } from './types';

function money(value: number | null, currency: string | null, compact = false) {
  if (value === null) return '—';
  if (!currency || !/^[A-Z]{3}$/.test(currency)) return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency, notation: compact ? 'compact' : 'standard', maximumFractionDigits: 2,
  }).format(value);
}

const formatDate = (date: string) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export default function Market() {
  const [symbol, setSymbol] = useState('MSFT');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const search = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!symbol.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      setQuote(await fetchQuote(symbol));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Market data could not be loaded.');
    } finally {
      setBusy(false);
    }
  };

  const latest = quote?.series.at(-1);
  const first = quote?.series[0];
  const maximum = quote ? Math.max(...quote.series.map(point => point.close), 1) : 1;

  return (
    <div className="market-page">
      <section className="subpage-heading">
        <h1>Market lookup</h1>
        <p>Daily closing prices and available fundamentals from Yahoo Finance.</p>
      </section>
      <form className="panel market-search" onSubmit={search}>
        <label className="input-shell">
          <Search size={17} aria-hidden="true" />
          <input value={symbol} onChange={event => setSymbol(event.target.value.toUpperCase())} maxLength={15} required aria-label="Ticker symbol" placeholder="MSFT" />
        </label>
        <button className="button primary" type="submit" disabled={busy}>
          {busy ? <LoaderCircle className="spin" size={17} /> : <ArrowRight size={17} />} Look up
        </button>
      </form>
      {error && <p className="alert" role="alert">{error}</p>}
      {quote && (
        <>
          <section className="panel quote-summary">
            <div><p className="eyebrow">{quote.symbol}</p><h2>{quote.name}</h2><p>Daily close · {quote.asOf}</p></div>
            <strong>{money(quote.price, quote.currency)}</strong>
          </section>
          <section className="metrics-grid" aria-label="Market fundamentals">
            {[
              ['Market capitalization', money(quote.marketCap, quote.currency, true)],
              ['Trailing P/E', quote.trailingPE?.toFixed(2) ?? '—'],
              ['52-week high', money(quote.yearHigh, quote.currency)],
              ['52-week low', money(quote.yearLow, quote.currency)],
            ].map(([label, value]) => <div className="panel metric" key={label}><p>{label}</p><strong>{value}</strong></div>)}
          </section>
          <section className="panel market-chart">
            <div className="panel-head"><div><h2>Daily closes</h2><p>Most recent month</p></div><TrendingUp size={20} aria-hidden="true" /></div>
            <div className="price-bars">
              {quote.series.map(point => <div key={point.date} tabIndex={0} role="img" aria-label={`${point.date} · ${money(point.close, quote.currency)}`} title={`${formatDate(point.date)} · ${money(point.close, quote.currency)}`} style={{ height: `${Math.max(1, point.close / maximum * 100)}%` }} />)}
            </div>
            {first && latest && <div className="market-dates"><span>{formatDate(first.date)}</span><span>{formatDate(latest.date)}</span></div>}
          </section>
        </>
      )}
    </div>
  );
}
