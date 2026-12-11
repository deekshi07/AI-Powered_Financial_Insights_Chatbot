import rules from '../../src/research_rules.json' with { type: 'json' };
import type { Answer, AnswerPart, Section } from './types.ts';

export const MAX_REPORT_CHARS = rules.maxReportChars;
export const MAX_QUESTION_CHARS = rules.maxQuestionChars;

const stopWords = new Set(rules.stopWords.split(' '));
const overview = new RegExp(rules.overview, 'i');
const advice = /\b(should i (buy|sell|invest|hold)|price target|recommend (a|an|buy|sell)|will (the )?(stock|price) (rise|fall|go))\b/i;
const topics = rules.topics.map(([title, pattern]) => ({
  title, regex: new RegExp(String.raw`\b(?:${pattern})\b`, 'gi'),
}));
const pagesPattern = /\bpages?\s+(\d+)(?:\s*[-–]\s*(\d+))?\b/i;
const partSeparator = /[?;\n]+|\s+and\s+(?=what|how|why|when|where|who|give|list|show)\b/i;
const valuesLine = /^[\s$€£₹¥\d.,()%+−–-]+$/;
const yearsPattern = /\b(?:(?:FY\s*)?(?:19|20)\d{2}|FY\s*\d{2})\b/gi;
const explicitYears = (text: string) => new Set(Array.from(text.matchAll(yearsPattern), ([match]) => {
  const value = match.replace(/^FY\s*/i, '');
  return value.length === 4 ? value : '20' + value;
}));
function wordStem(word: string) {
  if (word.length > 5 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 4 && !/(ss|us|is)$/.test(word)) word = word.replace(/s$/, '');
  if (word.length > 5) word = word.replace(/(?:ing|ed)$/, '');
  return word.length >= 4 ? word.replace(/e$/, '') : word;
}
const searchableWords = (text: string) => new Set(
  (text.replace(yearsPattern, '').toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter(word => !stopWords.has(word)).map(wordStem),
);

function matchingTopics(text: string) {
  const hits = topics.flatMap(topic => [...text.matchAll(topic.regex)].map(hit => ({
    topic, term: hit[0], start: hit.index, end: hit.index + hit[0].length,
  }))).sort((a, b) => a.start - b.start || b.end - a.end);
  let end = 0;
  const seen = new Set<string>();
  return hits.filter(hit => {
    if (hit.start < end || seen.has(hit.topic.title)) return false;
    end = hit.end;
    seen.add(hit.topic.title);
    return true;
  });
}

function questionParts(question: string) {
  return question.split(partSeparator).flatMap(piece => {
    const query = piece.trim();
    if (!query) return [];
    const hits = matchingTopics(query);
    if (hits.length < 2 || advice.test(query)) return [query];

    const separators = [0];
    for (let i = 1; i < hits.length; i += 1) {
      const gap = query.slice(hits[i - 1].end, hits[i].start);
      const join = /,\s*(?:and\s+)?|\band\s+|\bor\s+/i.exec(gap);
      if (join) separators.push(hits[i - 1].end + join.index + join[0].length);
    }
    if (separators.length === 1) return [query];
    const chunks = separators.map((start, index) => query.slice(start, separators[index + 1]).trim().replace(/[,\s]+$/, ''));
    const years = [...explicitYears(query)];
    const sharedYear = years.length === 1 ? years[0] : '';
    return chunks.map(part => sharedYear && !explicitYears(part).size ? part + ' ' + sharedYear : part);
  });
}

function sourceRows(section: Section) {
  const rows = section.text.split(/[\n;]+|(?<=[.!?])\s+(?=[A-Z])/).map(row => row.trim()).filter(Boolean);
  const result = [];
  let periodHeader = '';
  for (let index = 0; index < rows.length; index += 1) {
    let row = rows[index];
    if (!matchingTopics(row).length && explicitYears(row).size >= 2 && row.length < 140) {
      periodHeader = row;
      continue;
    }
    while (index + 1 < rows.length && valuesLine.test(rows[index + 1])) {
      row += ' ' + rows[++index];
    }
    result.push({ row, periodHeader });
  }
  return result;
}

function scopedSources(question: string, sections: Section[]) {
  const pages = question.match(pagesPattern);
  if (!pages) return sections;
  const start = Number(pages[1]);
  const end = Number(pages[2] ?? pages[1]);
  return sections.filter(source => {
    const page = Number(source.label.match(/^Page (\d+)$/i)?.[1]);
    return page >= start && page <= end;
  });
}

function review(sections: Section[]): Answer {
  if (!sections.length) return { text: rules.noMatch, evidence: [], mode: 'extractive' };
  const byPage = new Map<string, Section[]>();
  for (const section of sections) {
    const group = byPage.get(section.label) ?? [];
    group.push(section);
    byPage.set(section.label, group);
  }
  const parts = [...byPage].sort(([a], [b]) => {
    const first = Number(a.match(/^Page (\d+)$/)?.[1]);
    const second = Number(b.match(/^Page (\d+)$/)?.[1]);
    return first && second ? first - second : 0;
  }).map(([title, entries]) => ({
    title, text: entries.map(section => section.text).join('\n\n'), citations: entries.map(section => section.id),
  }));
  return {
    text: 'Open each section to read the full searchable text.',
    evidence: sections,
    mode: 'extractive',
    review: true,
    parts,
  };
}

function wantsReview(question: string) {
  return !advice.test(question) && (
    (overview.test(question) && matchingTopics(question).length === 0) || (pagesPattern.test(question) && searchableWords(question.replace(pagesPattern, '')).size === 0)
  );
}

function matchPart(question: string, sections: Section[]): { part: AnswerPart; evidence: Section[] } {
  if (advice.test(question)) {
    return { part: { title: question, text: rules.advice, citations: [] }, evidence: [] };
  }
  if (wantsReview(question)) {
    const result = review(sections);
    return {
      part: { title: question, text: result.parts?.map(part => part.title + '\n' + part.text).join('\n\n') ?? result.text,
        citations: result.evidence.map(section => section.id) },
      evidence: result.evidence,
    };
  }
  const primary = matchingTopics(question)[0];
  const query = searchableWords(question.replace(pagesPattern, '').replace(primary?.term ?? '', ''));
  const years = explicitYears(question);
  const matches = [];

  for (const [index, section] of sections.entries()) {
    const bodyWords = searchableWords(section.label + ' ' + section.text);
    if ([...query].some(word => !bodyWords.has(word))) continue;
    const sourceYears = explicitYears(section.label + ' ' + section.text);
    if ([...years].some(year => !sourceYears.has(year))) continue;

    for (const { row, periodHeader } of sourceRows(section)) {
      const rowTopics = matchingTopics(row);
      if (primary && !rowTopics.some(hit => hit.topic.title === primary.topic.title)) {
        // A generic cash-flow query also matches named cash-flow categories.
        if (primary.topic.title !== 'Cash flow' || !rowTopics.some(hit => ['Operating cash flow', 'Free cash flow'].includes(hit.topic.title))) continue;
      }
      const words = searchableWords(row);
      const hits = [...query].filter(word => words.has(word)).length;
      if (!primary && (!query.size || !hits)) continue;
      const yearMatches = [...years].filter(year => explicitYears(row + ' ' + periodHeader).has(year)).length;
      const numeric = /\d/.test(row);
      const score = (primary ? 5 : 0) + hits * 3 + yearMatches * 4 + (numeric ? 2 : 0);
      matches.push({ score, index, section, text: periodHeader && numeric ? periodHeader + '\n' + row : row });
    }
  }
  matches.sort((a, b) => b.score - a.score || a.index - b.index);
  const threshold = (matches[0]?.score ?? 1) - 1;
  const selected = new Map<string, typeof matches[number]>();
  for (const match of matches) {
    if (match.score < threshold) break;
    if (!selected.has(match.text)) selected.set(match.text, match);
  }
  const shown = [...selected.values()];
  const evidence = [...new Map([...selected.values()].map(match => [match.section.id, match.section])).values()];
  return {
    part: {
      title: question,
      text: shown.length ? shown.map(match => match.text).join('\n\n') : rules.noMatch,
      citations: evidence.map(section => section.id),
    },
    evidence,
  };
}

export function findAnswer(question: string, sections: Section[]): Answer {
  const scoped = scopedSources(question, sections);
  const questions = questionParts(question);
  if (questions.length <= 1 && wantsReview(question)) return review(scoped);

  const matches = questions.map(part => matchPart(part, scopedSources(part, sections)));
  const evidence = [...new Map(matches.flatMap(result => result.evidence.map(section => [section.id, section] as const))).values()];
  if (matches.length > 1) {
    return { text: 'Answers by question', parts: matches.map(result => result.part), evidence, mode: 'extractive' };
  }
  return { text: matches[0]?.part.text ?? rules.noMatch, evidence, mode: 'extractive' };
}

export function pageSections(text: string, page: number): Section[] {
  let rest = text.split(/\r?\n/).map(line => line.replace(/[^\S\r\n]+/g, ' ').trim()).filter(Boolean).join('\n');
  const sections: Section[] = [];
  while (rest) {
    const lastLine = rest.lastIndexOf('\n', 1600);
    const lastSpace = rest.lastIndexOf(' ', 1600);
    const end = rest.length <= 1600 ? rest.length : lastLine > 500 ? lastLine : lastSpace > 500 ? lastSpace : 1600;
    sections.push({ id: `p${page}-${sections.length + 1}`, label: `Page ${page}`, text: rest.slice(0, end) });
    rest = rest.slice(end).trimStart();
  }
  return sections;
}
