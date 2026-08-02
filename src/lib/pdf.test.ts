import { describe, expect, it } from 'vitest';
import { buildWorksheet } from './generator';
import { createAnswerKeyPdf, createWorksheetPdf } from './pdf';
import { DEFAULT_SETTINGS } from './types';

describe('PDF generation', () => {
  const worksheet = buildWorksheet(DEFAULT_SETTINGS, 20260803, '2026-08-03T00:00:00.000Z');

  it('creates a one-page A4 portrait worksheet', () => {
    const pdf = createWorksheetPdf(worksheet);
    const page = pdf.internal.pageSize;
    const bytes = pdf.output('arraybuffer');

    expect(pdf.getNumberOfPages()).toBe(1);
    expect(page.getWidth()).toBeCloseTo(210, 0);
    expect(page.getHeight()).toBeCloseTo(297, 0);
    expect(bytes.byteLength).toBeGreaterThan(6_000);
  });

  it('creates a separate answer key with the same worksheet code', () => {
    const worksheetPdf = createWorksheetPdf(worksheet);
    const answerPdf = createAnswerKeyPdf(worksheet);
    const worksheetText = new TextDecoder().decode(worksheetPdf.output('arraybuffer'));
    const answerText = new TextDecoder().decode(answerPdf.output('arraybuffer'));

    expect(answerPdf.getNumberOfPages()).toBe(1);
    expect(worksheetText).toContain(worksheet.code);
    expect(answerText).toContain(worksheet.code);
  });
});
