import type { Answer, Section } from './types.ts';

const stopWords = new Set('a an and are as at be by did do does for from had has have how i in is it me of on or report s say show tell than that the their them this to us was were what when where which who why will with would you'.split(' '));
const overview = /\b(summar\w*|overview|highlights|stood out|key takeaways|main points)\b/i;
const advice = /\b(should i (buy|sell|invest|hold)|price target|recommend (a|an|buy|sell)|will (the )?(stock|price) (rise|fall|go))\b/i;

function terms(text: string) {
  return new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(word => !stopWords.has(word)));
}

function excerpt(text: string, query: Set<string>) {
  if (text.length <= 350) return text;
  const sentences = text.split(/(?<=[.?!])\s+/);
  const score = (sentence: string) => [...terms(sentence)].filter(word => query.has(word)).length;
  const [best] = sentences.sort((a, b) => score(b) - score(a));
  return best.length <= 350 ? best : best.slice(0, 347).replace(/\s+\S*$/, '') + '…';
}

export function findAnswer(question: string, sections: Section[]): Answer {
  if (advice.test(question)) {
    return { text: 'I can explain reported figures and compare periods using this report. Ask about revenue, earnings, or cash flow.', mode: 'extractive', evidence: [] };
  }
  const query = terms(question);
  const scores = sections.map(section => {
    const heading = terms(section.label);
    const body = terms(section.text);
    return { section, score: [...query].reduce((sum, term) => sum + (heading.has(term) ? 3 : body.has(term) ? 1 : 0), 0) };
  }).sort((a, b) => b.score - a.score);
  const threshold = Math.max(1, (scores[0]?.score ?? 0) - 1);
  const evidence = overview.test(question)
    ? sections.slice(0, 3)
    : scores.filter(item => item.score >= threshold).slice(0, 3).map(item => item.section);

  return {
    text: evidence.length
      ? evidence.map(section => excerpt(section.text, query)).join('\n\n')
      : 'I couldn’t find evidence for that question in this report. Try asking about a metric, a segment, or a specific period.',
    evidence,
    mode: 'extractive',
  };
}

export function pageSections(text: string, page: number): Section[] {
  let rest = text.replace(/\s+/g, ' ').trim();
  const sections: Section[] = [];
  while (rest) {
    const lastSpace = rest.lastIndexOf(' ', 1600);
    const end = rest.length <= 1600 ? rest.length : lastSpace > 500 ? lastSpace : 1600;
    sections.push({ id: `p${page}-${sections.length + 1}`, label: `Page ${page}`, text: rest.slice(0, end) });
    rest = rest.slice(end).trimStart();
  }
  return sections;
}
