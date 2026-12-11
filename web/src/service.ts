import type { Answer, Quote, Report, ServiceStatus } from './types';
import { findAnswer } from './research';

const publicDemo = import.meta.env.VITE_PUBLIC_DEMO === 'true';
const browserMode: ServiceStatus = { available: false, groq: false, market: false };
const uploadLimit = 8 * 1024 * 1024;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, { ...init, signal: init?.signal ?? AbortSignal.timeout(18_000) });
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { detail?: unknown } | null;
    throw new Error(typeof data?.detail === 'string' ? data.detail : 'The research API is temporarily unavailable.');
  }
  return response.json() as Promise<T>;
}

export async function fetchStatus(signal: AbortSignal): Promise<ServiceStatus> {
  if (publicDemo) return browserMode;
  try {
    return await request<ServiceStatus>('/status', { signal });
  } catch {
    return browserMode;
  }
}

export async function loadReport(file: File, online: boolean): Promise<Report> {
  if (file.size > uploadLimit) throw new Error('Choose a PDF under 8 MB.');
  if (online) {
    return request<Report>('/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf', 'X-Report-Name': encodeURIComponent(file.name) },
      body: file,
    });
  }
  const { readPdf } = await import('./pdf');
  return readPdf(file);
}

export async function askReport(question: string, report: Report, online: boolean, useGroq: boolean): Promise<Answer> {
  if (!online) return findAnswer(question, report.sections);
  return request<Answer>('/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, sections: report.sections, use_groq: useGroq }),
  });
}

export const fetchQuote = (symbol: string) => request<Quote>(`/market/${encodeURIComponent(symbol.trim().toUpperCase())}`);
