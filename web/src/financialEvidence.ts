import rules from '../../src/financial_evidence.json' with { type: 'json' };

export const NO_FINANCIAL_EVIDENCE = rules.rejection;
const labels = new RegExp(rules.label, 'gi');
const amount = new RegExp(rules.amount, 'i');
const tableHeading = new RegExp(rules.tableHeading, 'i');
const tableNumber = new RegExp(rules.tableNumber);
const plainNumber = new RegExp(rules.plainNumber, 'g');
const unitHeader = new RegExp(rules.unitHeader, 'i');
const clauseEnd = /[.!?](?=\s|$)/;

export function hasFinancialEvidence(text: string): boolean {
  const hasTableHeading = tableHeading.test(text);
  const hasUnitHeader = unitHeader.test(text);
  for (const clause of text.replace(/\bRs\.(?=\s*\d)/gi, 'Rs ').split(clauseEnd)) {
    for (const label of clause.matchAll(labels)) {
      const end = label.index + label[0].length;
      const before = clause.slice(Math.max(0, label.index - 80), label.index);
      const after = clause.slice(end, end + 80);
      if (amount.test(before) || amount.test(after)) return true;
      if (hasTableHeading && tableNumber.test(after)) return true;
      if (hasUnitHeader && [...after.matchAll(plainNumber)].some(([number]) => !/^(?:19|20)\d{2}$/.test(number))) return true;
    }
  }
  return false;
}
