import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, BookOpen, CircleHelp, FileText,
  FileUp, CodeXml, Layers3, LoaderCircle, MessageSquareText, RotateCcw, Search, Sparkles, X,
} from 'lucide-react';
import sampleData from '../../src/sample_report.json';
import Market from './Market';
import { askReport, fetchStatus, loadReport } from './service';
import { MAX_QUESTION_CHARS } from './research';
import type { Answer, Report, Section, ServiceStatus } from './types';

const sample: Report = sampleData;
const samplePrompts = [
  { text: 'Review the whole report', Icon: Sparkles },
  { text: 'How did Azure perform?', Icon: BarChart3 },
  { text: 'What was operating cash flow?', Icon: Layers3 },
];
const pdfPrompts = [
  { text: 'Review the whole report', Icon: Sparkles },
  { text: 'What does it say about revenue?', Icon: BarChart3 },
  { text: 'What does it say about cash flow?', Icon: Layers3 },
];

type View = 'research' | 'sources' | 'market';
type Exchange = { id: string; question: string; answer: Answer };

function EvidenceDialog({ section, report, onClose }: { section: Section; report: Report; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="evidence-dialog"
      aria-labelledby="evidence-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="dialog-content">
        <header className="panel-head">
          <div><p className="eyebrow">{report.title}</p><h2 id="evidence-title">{section.label}</h2></div>
          <button type="button" className="icon-button" aria-label="Close excerpt" onClick={onClose}><X size={21} /></button>
        </header>
        <p className="evidence-text">{section.text}</p>
        {report.sourceUrl && <a className="button secondary" href={report.sourceUrl} target="_blank" rel="noreferrer">Original earnings release <ArrowUpRight size={16} /></a>}
      </div>
    </dialog>
  );
}

function Hero({ report, onSources }: { report: Report; onSources: () => void }) {
  const companyReport = !!report.company;
  return (
    <section className="report-hero" aria-labelledby="report-heading">
      <div className="report-copy">
        <p className="hero-tag"><span aria-hidden="true" /> {companyReport ? 'Archived earnings release' : 'Uploaded PDF'}</p>
        <h1 id="report-heading">{report.company ?? report.title}</h1>
        <p className="hero-caption">
          {companyReport ? `${report.period} earnings · Published ${report.date}` : `${report.pages} pages · ${report.sections.length} searchable excerpts`}
        </p>
        <button className="hero-link" type="button" onClick={onSources}>Explore sources <ArrowDownRight size={16} aria-hidden="true" /></button>
      </div>
      {companyReport && (
        <div className="hero-symbol">
          <span className="hero-symbol-label">NASDAQ</span>
          <span>{report.ticker}</span>
          <span className="hero-symbol-period">{report.period}</span>
        </div>
      )}
    </section>
  );
}

function Metrics({ metrics }: { metrics: NonNullable<Report['metrics']> }) {
  return (
    <section className="metrics-grid" aria-label="Quarterly results">
      {metrics.map(item => (
        <article className="panel metric" key={item.label}>
          <p>{item.label}</p>
          <div><strong>{item.value}</strong><span className="gain">{item.change}<span className="sr-only"> year over year</span></span></div>
          <small>Year over year</small>
        </article>
      ))}
    </section>
  );
}

function Segments({ segments }: { segments: NonNullable<Report['segments']> }) {
  const largest = Math.max(...segments.map(item => item.value));
  return (
    <section className="panel segments-panel" aria-labelledby="segments-title">
      <div className="panel-head">
        <div><h2 id="segments-title">Segment revenue</h2><p>Quarter ended June 30, 2025</p></div>
        <BarChart3 size={19} aria-hidden="true" />
      </div>
      <div className="segment-bars">
        {segments.map(segment => (
          <div className="segment" key={segment.label}>
            <div className="segment-label"><span>{segment.label}</span><strong>${segment.value.toFixed(1)}B</strong></div>
            <div className="segment-track" aria-hidden="true"><span style={{ width: `${segment.value / largest * 100}%` }} /></div>
            <span className="segment-growth">+{segment.growth}% year over year</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function SourceList({ report, brief = false, onOpen }: { report: Report; brief?: boolean; onOpen: (section: Section) => void }) {
  const [query, setQuery] = useState('');
  const sections = brief ? report.sections.slice(0, 3) : report.sections.filter(section =>
    `${section.label} ${section.text}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className={`panel sources-panel${brief ? ' compact' : ''}`} aria-label="Source excerpts">
      <div className="panel-head">
        <div><h2>Source excerpts</h2><p>{brief ? report.title : `${sections.length} of ${report.sections.length} excerpts`}</p></div>
        <BookOpen size={19} aria-hidden="true" />
      </div>
      {!brief && (
        <label className="input-shell source-search">
          <Search size={17} aria-hidden="true" />
          <input aria-label="Filter source excerpts" placeholder="Search the report" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
      )}
      <div className="source-rows">
        {sections.map((section, index) => (
          <button type="button" className="source-row" key={section.id} onClick={() => onOpen(section)}>
            <span className="source-row-icon"><FileText size={16} aria-hidden="true" /></span>
            <span className="source-row-text"><strong>{section.label}</strong>{!brief && <span>{section.text}</span>}</span>
            {brief ? <span className="source-number">{String(index + 1).padStart(2, '0')}</span> : <ArrowUpRight size={17} aria-hidden="true" />}
          </button>
        ))}
        {!sections.length && <p className="empty">No excerpts match your search.</p>}
      </div>
    </section>
  );
}

function AnswerContent({ answer, onOpen }: { answer: Answer; onOpen: (section: Section) => void }) {
  const sources = new Map(answer.evidence.map(section => [section.id, section]));
  const citations = (ids: string[]) => ids.length > 0 && (
    <div className="citations" aria-label="Cited excerpts">
      {ids.map((id, index) => {
        const section = sources.get(id);
        return section && (
          <button type="button" key={id} onClick={() => onOpen(section)}>
            <span>{index + 1}</span>{section.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="answer">
      <span className="answer-label"><Sparkles size={15} aria-hidden="true" /> {answer.review ? 'Full report review' : answer.mode === 'groq' ? 'Groq summary' : 'Report excerpts'}</span>
      <p>{answer.text}</p>
      {answer.parts?.length ? (
        <div className="answer-parts">
          {answer.parts.map((part, index) => answer.review ? (
            <details className="answer-part" key={part.title}>
              <summary>{part.title}</summary>
              <p>{part.text}</p>
              {citations(part.citations)}
            </details>
          ) : (
            <section className="answer-part" key={index}>
              <h3>{part.title}</h3>
              <p>{part.text}</p>
              {citations(part.citations)}
            </section>
          ))}
        </div>
      ) : citations(answer.evidence.map(section => section.id))}
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<View>('research');
  const [report, setReport] = useState<Report>(sample);
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState<Exchange[]>([]);
  const [evidence, setEvidence] = useState<Section | null>(null);
  const [service, setService] = useState<ServiceStatus>({ available: false, market: false, groq: false });
  const [useGroq, setUseGroq] = useState(false);
  const [asking, setAsking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const chatLog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchStatus(controller.signal).then(result => { if (!controller.signal.aborted) setService(result); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const log = chatLog.current;
    const latest = log?.lastElementChild as HTMLElement | null;
    if (log && latest) log.scrollTop = Math.min(latest.offsetTop, log.scrollHeight - log.clientHeight);
  }, [chat, asking]);

  const goTo = (next: View) => {
    setView(next);
    window.scrollTo({ top: 0 });
  };
  const activateReport = (next: Report) => {
    setReport(next);
    setChat([]);
    setQuestion('');
    setError('');
    setUploadError('');
    goTo('research');
  };
  const importPdf = async (file?: File) => {
    if (!file || asking || uploading) return;
    setUploading(true);
    setUploadError('');
    try {
      activateReport(await loadReport(file, service.available));
    } catch (failure) {
      setUploadError(failure instanceof Error ? failure.message : 'The PDF could not be read.');
    } finally {
      setUploading(false);
    }
  };
  const ask = async (text: string) => {
    const next = text.trim();
    if (!next || asking || uploading) return;
    setAsking(true);
    setError('');
    setQuestion('');
    try {
      const answer = await askReport(next, report, service.available, useGroq);
      setChat(previous => [...previous, { id: crypto.randomUUID(), question: next, answer }]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The question could not be processed.');
      setQuestion(next);
    } finally {
      setAsking(false);
    }
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void ask(question); };
  const isSample = report.id === sample.id;
  const promptList = isSample ? samplePrompts : pdfPrompts;

  return (
    <div className="layout">
      <a href="#main" className="skip-link">Skip to research</a>
      <aside className="sidebar">
        <button className="brand" type="button" aria-label="Financial Insights research" onClick={() => goTo('research')}>
          <span className="brand-icon"><BarChart3 size={22} strokeWidth={2.5} aria-hidden="true" /></span>
          <span>Financial <br />Insights</span>
        </button>
        <nav className="nav" aria-label="Workspace navigation">
          <button type="button" aria-current={view === 'research' ? 'page' : undefined} onClick={() => goTo('research')}><MessageSquareText size={18} /> Research</button>
          <button type="button" aria-current={view === 'sources' ? 'page' : undefined} onClick={() => goTo('sources')}><BookOpen size={18} /> Sources</button>
          {service.market && <button type="button" aria-current={view === 'market' ? 'page' : undefined} onClick={() => goTo('market')}><BarChart3 size={18} /> Markets</button>}
        </nav>
        <div className="sidebar-reports">
          <h2>Report</h2>
          <button type="button" className="active-report" onClick={() => goTo('research')}>
            <FileText size={17} aria-hidden="true" />
            <span><strong>{report.title}</strong><small>{isSample ? 'Public sample' : 'Uploaded PDF'}</small></span>
          </button>
          {!isSample && <button type="button" className="sample-link" disabled={asking || uploading} onClick={() => activateReport(sample)}>Open Microsoft sample <ArrowUpRight size={14} /></button>}
        </div>
        <div className="sidebar-foot">
          <span className="mode-dot" aria-hidden="true" />
          <div><strong>{service.available ? 'Server connected' : 'Browser demo'}</strong><small>{service.available ? 'FastAPI research service' : 'PDFs stay in this tab'}</small></div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{view === 'research' ? 'Earnings research' : view === 'sources' ? 'Sources' : 'Markets'}</strong></div>
          <div className="topbar-actions">
            <a className="icon-button github-link" href="https://github.com/deekshi07/AI-Powered_Financial_Insights_Chatbot" target="_blank" rel="noreferrer" aria-label="GitHub repository"><CodeXml size={19} aria-hidden="true" /></a>
            <input type="file" accept="application/pdf,.pdf" ref={fileInput} hidden onChange={event => { void importPdf(event.target.files?.[0]); event.target.value = ''; }} />
            <button className="button primary" type="button" disabled={asking || uploading} onClick={() => fileInput.current?.click()}>
              {uploading ? <LoaderCircle className="spin" size={17} /> : <FileUp size={17} />} {uploading ? 'Reading PDF…' : 'Upload PDF'}
            </button>
          </div>
        </header>

        <main id="main" className="main" tabIndex={-1}>
          {uploadError && <p className="alert" role="alert">{uploadError}</p>}
          {report.pages && report.readablePages !== undefined && report.readablePages < report.pages && view !== 'market' && (
            <p className="alert">Search covers {report.readablePages} of {report.pages} pages. Use a searchable copy for the remaining pages.</p>
          )}
          {!isSample && view !== 'market' && <button type="button" className="mobile-sample" disabled={asking || uploading} onClick={() => activateReport(sample)}>Open Microsoft sample <ArrowRight size={15} /></button>}
          {view === 'research' && (
            <>
              <Hero report={report} onSources={() => goTo('sources')} />
              {report.metrics && <Metrics metrics={report.metrics} />}
              <div className="research-grid">
                <section className="panel chat-panel" aria-labelledby="chat-heading">
                  <div className="panel-head chat-head">
                    <div className="chat-title"><span className="chat-icon"><MessageSquareText size={20} aria-hidden="true" /></span><div><h2 id="chat-heading">Ask this report</h2><p>{report.title}</p></div></div>
                    {chat.length > 0 && <button type="button" className="icon-button" aria-label="Clear conversation" disabled={asking} onClick={() => setChat([])}><RotateCcw size={18} aria-hidden="true" /></button>}
                  </div>
                  <div className="chat-log" ref={chatLog} role="log" aria-live="polite">
                    {chat.length === 0 && !asking && (
                      <div className="prompt-intro">
                        <h3>Start with a question</h3>
                        <p>Ask several questions with Shift+Enter between them. Open citations to check the details.</p>
                        <div className="prompts">
                          {promptList.map(({ text, Icon }) => <button key={text} type="button" disabled={uploading} onClick={() => void ask(text)}><Icon size={16} aria-hidden="true" /><span>{text}</span><ArrowUpRight size={15} aria-hidden="true" /></button>)}
                        </div>
                      </div>
                    )}
                    {chat.map(entry => (
                      <div className="exchange" key={entry.id}>
                        <p className="chat-question">{entry.question}</p>
                        <AnswerContent answer={entry.answer} onOpen={setEvidence} />
                      </div>
                    ))}
                    {asking && <p className="asking" role="status"><LoaderCircle className="spin" size={17} /> Finding supporting excerpts…</p>}
                  </div>
                  <div className="composer">
                    {error && <p className="alert" role="alert">{error}</p>}
                    <form onSubmit={submit} className="question-form">
                      <textarea
                        aria-label="Ask a question about this report"
                        placeholder="Ask about this report…"
                        value={question}
                        rows={2}
                        maxLength={MAX_QUESTION_CHARS}
                        onChange={event => setQuestion(event.target.value)}
                        onKeyDown={event => {
                          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                            event.preventDefault();
                            event.currentTarget.form?.requestSubmit();
                          }
                        }}
                      />
                      <button className="button primary" type="submit" disabled={asking || uploading || !question.trim()} aria-label="Send question"><ArrowRight size={19} /></button>
                    </form>
                    {service.groq && <label className="groq-toggle">
                      <input type="checkbox" checked={useGroq} onChange={event => setUseGroq(event.target.checked)} />
                      Send matched excerpts to Groq to summarize
                    </label>}
                  </div>
                </section>
                <div className="report-insights">
                  {report.segments && <Segments segments={report.segments} />}
                  <SourceList report={report} brief onOpen={setEvidence} />
                </div>
              </div>
            </>
          )}
          {view === 'sources' && (
            <>
              <section className="subpage-heading">
                <div><h1>Report sources</h1><p>{report.title}</p></div>
                {report.sourceUrl && <a className="button secondary" href={report.sourceUrl} target="_blank" rel="noreferrer">Original release <ArrowUpRight size={16} /></a>}
              </section>
              <SourceList key={report.id} report={report} onOpen={setEvidence} />
            </>
          )}
          {view === 'market' && <Market />}
        </main>
        <footer className="footer"><CircleHelp size={15} aria-hidden="true" /><span>Research tool. Verify figures against the original report.</span></footer>
      </div>
      {evidence && <EvidenceDialog section={evidence} report={report} onClose={() => setEvidence(null)} />}
    </div>
  );
}
