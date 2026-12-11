import type { Report, Section } from './types';
import { MAX_REPORT_CHARS, pageSections } from './research';
import { hasFinancialEvidence, NO_FINANCIAL_EVIDENCE } from './financialEvidence';

export const MAX_UPLOAD = 8 * 1024 * 1024;

export async function readPdf(file: File): Promise<Report> {
  if (file.size > MAX_UPLOAD) throw new Error('Choose a PDF under 8 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const prefix = new TextDecoder().decode(bytes.slice(0, 1024)).trimStart();
  if (!prefix.startsWith('%PDF-')) throw new Error('Choose a valid PDF file.');

  const [pdf, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdf.GlobalWorkerOptions.workerSrc = worker.default;

  const task = pdf.getDocument({ data: bytes });
  try {
    const document = await task.promise;
    if (document.numPages < 1 || document.numPages > 40) {
      throw new Error('Choose a PDF with 1–40 pages.');
    }
    const financial: Section[] = [];
    const context: Section[] = [];
    let totalChars = 0;
    let readablePages = 0;
    for (let pageNum = 1; pageNum <= document.numPages; pageNum += 1) {
      const page = await document.getPage(pageNum);
      const content = await page.getTextContent();
      let text = '';
      let previousY: number | undefined;
      for (const item of content.items) {
        if (!('str' in item)) continue;
        const y = item.transform[5];
        if (previousY !== undefined && Math.abs(y - previousY) > 3 && !text.endsWith('\n')) text += '\n';
        text += item.str + (item.hasEOL ? '\n' : ' ');
        previousY = y;
      }
      const sections = pageSections(text, pageNum);
      if (sections.length) readablePages += 1;
      for (const section of sections) {
        totalChars += section.text.length;
        if (totalChars > MAX_REPORT_CHARS) throw new Error('Choose a shorter report so its full text can be searched.');
        const bucket = hasFinancialEvidence(section.text) ? financial : context;
        bucket.push(section);
      }
    }
    if (!readablePages) throw new Error('This PDF has no selectable text. Try a text-based copy.');
    if (!financial.length) throw new Error(NO_FINANCIAL_EVIDENCE);
    return {
      id: crypto.randomUUID(),
      title: file.name.replace(/\.pdf$/i, '').slice(0, 100) || 'Uploaded report',
      pages: document.numPages,
      readablePages,
      sections: [...financial, ...context],
    };
  } catch (error) {
    if (error instanceof pdf.PasswordException) throw new Error('Upload an unlocked copy of this PDF.');
    if (error instanceof pdf.InvalidPDFException) throw new Error('This PDF could not be opened.');
    throw error;
  } finally {
    await task.destroy();
  }
}
