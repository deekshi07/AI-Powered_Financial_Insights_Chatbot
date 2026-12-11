export interface Section {
  id: string;
  label: string;
  text: string;
}

export interface Report {
  id: string;
  title: string;
  company?: string;
  ticker?: string;
  period?: string;
  date?: string;
  sourceUrl?: string;
  pages?: number;
  readablePages?: number;
  metrics?: Array<{ label: string; value: string; change: string }>;
  segments?: Array<{ label: string; value: number; growth: number }>;
  sections: Section[];
}

export interface AnswerPart {
  title: string;
  text: string;
  citations: string[];
}

export interface Answer {
  text: string;
  mode: 'extractive' | 'groq';
  parts?: AnswerPart[];
  review?: boolean;
  evidence: Section[];
}

export interface ServiceStatus {
  available: boolean;
  groq: boolean;
  market: boolean;
}

export interface Quote {
  symbol: string;
  name: string;
  currency: string | null;
  asOf: string;
  retrievedAt: string;
  price: number;
  marketCap: number | null;
  trailingPE: number | null;
  yearHigh: number | null;
  yearLow: number | null;
  series: Array<{ date: string; close: number }>;
}
