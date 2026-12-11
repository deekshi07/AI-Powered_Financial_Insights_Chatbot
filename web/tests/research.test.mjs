import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findAnswer, pageSections } from '../src/research.ts';
import { hasFinancialEvidence } from '../src/financialEvidence.ts';

const cases = JSON.parse(readFileSync(new URL('../../tests/financial_evidence_cases.json', import.meta.url), 'utf8'));

const report = JSON.parse(readFileSync(new URL('../../src/sample_report.json', import.meta.url), 'utf8'));

test('the public demo identifies the cash flow and Azure source sections', () => {
  const cash = findAnswer('What was operating cash flow?', report.sections);
  assert.equal(cash.mode, 'extractive');
  assert.deepEqual(cash.evidence.map(section => section.id), ['cash-flow']);
  assert.match(cash.text, /\$42\.647 billion/);
  assert.equal(findAnswer('How did Azure perform?', report.sections).evidence[0].id, 'cloud');
});

test('unrelated questions and requests for a trading recommendation have no citations', () => {
  assert.equal(findAnswer('Who won Wimbledon?', report.sections).evidence.length, 0);
  assert.equal(findAnswer('Should I buy Microsoft?', report.sections).evidence.length, 0);
});

test('long PDF pages become bounded excerpts with page labels', () => {
  const sections = pageSections('Cash flow was reported. '.repeat(190), 2);
  assert(sections.length > 1);
  assert(sections.every(section => section.label === 'Page 2' && section.text.length <= 1600));
  assert.equal(sections[0].id, 'p2-1');
});

test('the browser applies the shared financial evidence rules', () => {
  for (const item of cases) {
    assert.equal(hasFinancialEvidence(item.text), item.expected, item.title);
  }
});
