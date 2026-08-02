import { jsPDF } from 'jspdf';
import { formatAnswer, operationLabel } from './generator';
import type { Problem, Worksheet } from './types';

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 8;
const HEADER_HEIGHT = 25;
const FOOTER_HEIGHT = 7;
const GRID_TOP = MARGIN + HEADER_HEIGHT;
const GRID_WIDTH = PAGE_WIDTH - MARGIN * 2;
const GRID_HEIGHT = PAGE_HEIGHT - GRID_TOP - FOOTER_HEIGHT;
const PDF_SYMBOLS: Record<Problem['operation'], string> = {
  addition: '+',
  subtraction: '-',
  multiplication: 'x',
  division: '÷'
};

type ProblemSection = {
  operation: Problem['operation'];
  problems: Problem[];
};

function safeFileName(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'math-practice'
  );
}

function drawHeader(doc: jsPDF, worksheet: Worksheet, answerKey: boolean): void {
  const inkSaver = worksheet.settings.inkSaver;
  const title = (answerKey ? worksheet.settings.title + ' Answer Key' : worksheet.settings.title).toUpperCase();

  doc.setLineWidth(0.35);
  doc.setDrawColor(15, 15, 15);
  if (inkSaver) {
    doc.setFillColor(255, 255, 255);
    doc.rect(MARGIN, MARGIN, GRID_WIDTH, 11, 'D');
    doc.setTextColor(15, 15, 15);
  } else {
    doc.setFillColor(11, 38, 107);
    doc.rect(MARGIN, MARGIN, GRID_WIDTH, 11, 'F');
    doc.setTextColor(255, 255, 255);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(title.length > 34 ? 12 : 15);
  doc.text(title, PAGE_WIDTH / 2, MARGIN + 7.6, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(20, 20, 20);
  doc.setFontSize(7);
  if (!answerKey) {
    const y = MARGIN + 18;
    doc.text('Name', MARGIN, y);
    doc.line(MARGIN + 10, y, MARGIN + 95, y);
    doc.text('Grade', MARGIN + 102, y);
    doc.line(MARGIN + 113, y, MARGIN + 145, y);
    doc.text('Date', MARGIN + 152, y);
    doc.line(MARGIN + 161, y, PAGE_WIDTH - MARGIN, y);
  } else {
    const remainderCount = worksheet.problems.filter(
      (problem) => typeof problem.remainder === 'number'
    ).length;
    const note = remainderCount
      ? String(remainderCount) + ' division problem' + (remainderCount === 1 ? '' : 's') + ' use remainders.'
      : 'All division problems divide evenly.';
    doc.text(note, MARGIN, MARGIN + 18);
  }
}

function problemFontSize(problem: Problem): number {
  const length = Math.max(String(problem.left).length, String(problem.right).length);
  if (length >= 4) return 7.6;
  if (length >= 3) return 8.8;
  return 10.5;
}

function drawProblem(
  doc: jsPDF,
  problem: Problem,
  x: number,
  y: number,
  width: number,
  height: number,
  answerKey: boolean,
  inkSaver: boolean
): void {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(4.2);
  doc.setTextColor(130, 130, 130);
  doc.text(String(problem.id).padStart(2, '0'), x + 1, y + 3);

  if (problem.operation === 'division') {
    const answer = formatAnswer(problem);
    const boxWidth = width * 0.56;
    const boxX = x + width * 0.22;
    const boxY = y + height * 0.17;
    const textY = y + height * 0.7;
    const bracketX = x + width * 0.43;
    const bracketTop = textY - 4.2;
    const dividendX = bracketX + 1.8;

    doc.setDrawColor(120, 120, 120);
    doc.setLineWidth(0.25);
    doc.rect(boxX, boxY, boxWidth, 4.2);

    if (answerKey) {
      doc.setTextColor(inkSaver ? 15 : 11, inkSaver ? 15 : 38, inkSaver ? 15 : 107);
      doc.setFont('courier', 'bold');
      doc.setFontSize(answer.length > 8 ? 4.5 : 5.6);
      doc.text(answer, boxX + boxWidth / 2, boxY + 3, { align: 'center' });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(problemFontSize(problem));
    doc.setTextColor(10, 10, 10);
    doc.text(String(problem.right), bracketX - 1.4, textY, { align: 'right' });
    doc.setDrawColor(10, 10, 10);
    doc.setLineWidth(0.45);
    doc.line(bracketX, bracketTop, bracketX, textY + 1.5);
    doc.line(bracketX, bracketTop, x + width * 0.86, bracketTop);
    doc.text(String(problem.left), dividendX, textY);
    return;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(problemFontSize(problem));
  doc.setTextColor(10, 10, 10);
  const rightEdge = x + width * 0.66;
  const topY = y + height * 0.4;
  doc.text(String(problem.left), rightEdge, topY, { align: 'right' });
  doc.text(PDF_SYMBOLS[problem.operation], rightEdge - width * 0.42, topY + 5, { align: 'left' });
  doc.text(String(problem.right), rightEdge, topY + 5, { align: 'right' });

  const boxX = x + width * 0.22;
  const boxY = y + height - 6;
  const boxWidth = width * 0.56;
  doc.setDrawColor(120, 120, 120);
  doc.setLineWidth(0.25);
  if (answerKey) {
    const answer = formatAnswer(problem);
    doc.rect(boxX, boxY, boxWidth, 4.2);
    doc.setTextColor(inkSaver ? 15 : 11, inkSaver ? 15 : 38, inkSaver ? 15 : 107);
    doc.setFont('courier', 'bold');
    doc.setFontSize(answer.length > 8 ? 4.7 : 5.8);
    doc.text(answer, boxX + boxWidth / 2, boxY + 3, { align: 'center' });
  } else {
    doc.rect(boxX, boxY, boxWidth, 4.2);
  }
}

function sections(worksheet: Worksheet): ProblemSection[] {
  const operations: Problem['operation'][] = ['addition', 'subtraction', 'multiplication', 'division'];
  return operations
    .map((operation) => ({
      operation,
      problems: worksheet.problems.filter((problem) => problem.operation === operation)
    }))
    .filter((section) => section.problems.length > 0);
}

function drawMixedGrid(
  doc: jsPDF,
  worksheet: Worksheet,
  answerKey: boolean,
  top = GRID_TOP,
  height = GRID_HEIGHT
): void {
  const gap = 1;
  const cellWidth = (GRID_WIDTH - gap * 9) / 10;
  const cellHeight = (height - gap * 9) / 10;

  worksheet.problems.forEach((problem, index) => {
    const column = index % 10;
    const row = Math.floor(index / 10);
    drawProblem(
      doc,
      problem,
      MARGIN + column * (cellWidth + gap),
      top + row * (cellHeight + gap),
      cellWidth,
      cellHeight,
      answerKey,
      worksheet.settings.inkSaver
    );
  });
}

function drawSectionedGrid(doc: jsPDF, worksheet: Worksheet, answerKey: boolean): void {
  const worksheetSections = sections(worksheet);

  if (worksheetSections.length === 1) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(10, 10, 10);
    doc.text(operationLabel(worksheetSections[0].operation).toUpperCase() + ':', MARGIN, GRID_TOP + 1.5);
    drawMixedGrid(
      doc,
      { ...worksheet, problems: worksheetSections[0].problems },
      answerKey,
      GRID_TOP + 5,
      GRID_HEIGHT - 5
    );
    return;
  }

  const sectionGap = 4;
  const sectionWidth = (GRID_WIDTH - sectionGap) / 2;
  const sectionHeight = (GRID_HEIGHT - sectionGap) / 2;

  worksheetSections.forEach((section, index) => {
    const sectionX = MARGIN + (index % 2) * (sectionWidth + sectionGap);
    const sectionY = GRID_TOP + Math.floor(index / 2) * (sectionHeight + sectionGap);
    const labelHeight = 5;
    const gap = 1;
    const columns = 5;
    const rows = Math.max(1, Math.ceil(section.problems.length / columns));
    const cellWidth = (sectionWidth - gap * (columns - 1)) / columns;
    const cellHeight = (sectionHeight - labelHeight - gap * (rows - 1)) / rows;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(10, 10, 10);
    doc.text(operationLabel(section.operation).toUpperCase() + ':', sectionX, sectionY + 2.6);

    section.problems.forEach((problem, problemIndex) => {
      const column = problemIndex % columns;
      const row = Math.floor(problemIndex / columns);
      drawProblem(
        doc,
        problem,
        sectionX + column * (cellWidth + gap),
        sectionY + labelHeight + row * (cellHeight + gap),
        cellWidth,
        cellHeight,
        answerKey,
        worksheet.settings.inkSaver
      );
    });
  });
}

function drawFooter(doc: jsPDF, worksheet: Worksheet, answerKey: boolean): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(118, 125, 138);
  doc.text(
    answerKey ? 'Answer key · ' + worksheet.code : '100-problem practice grid · ' + worksheet.code,
    MARGIN,
    PAGE_HEIGHT - 2.7
  );
  doc.text('Generated with Practice Press', PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 2.7, {
    align: 'right'
  });
}

function createDocument(worksheet: Worksheet, answerKey: boolean): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  doc.setProperties({
    title: worksheet.settings.title + (answerKey ? ' - Answer Key' : ''),
    subject: 'Arithmetic practice worksheet ' + worksheet.code,
    creator: 'Practice Press'
  });

  drawHeader(doc, worksheet, answerKey);

  if (worksheet.settings.shuffle) drawMixedGrid(doc, worksheet, answerKey);
  else drawSectionedGrid(doc, worksheet, answerKey);

  drawFooter(doc, worksheet, answerKey);
  return doc;
}

export function createWorksheetPdf(worksheet: Worksheet): jsPDF {
  return createDocument(worksheet, false);
}

export function createAnswerKeyPdf(worksheet: Worksheet): jsPDF {
  return createDocument(worksheet, true);
}

export function downloadWorksheetPdf(worksheet: Worksheet): void {
  const doc = createWorksheetPdf(worksheet);
  doc.save(safeFileName(worksheet.settings.title) + '-' + worksheet.code.toLowerCase() + '.pdf');
}

export function downloadAnswerKeyPdf(worksheet: Worksheet): void {
  const doc = createAnswerKeyPdf(worksheet);
  doc.save(
    safeFileName(worksheet.settings.title) +
      '-' +
      worksheet.code.toLowerCase() +
      '-answer-key.pdf'
  );
}
