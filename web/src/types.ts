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
  limited?: boolean;
  metrics?: Array<{ label: string; value: string; change: string }>;
  segments?: Array<{ label: string; value: number; growth: number }>;
  sections: Section[];
}

export interface Answer {
  text: string;
  mode: 'extractive' | 'groq';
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
