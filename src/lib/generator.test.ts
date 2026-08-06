import { describe, expect, it } from 'vitest';
import { buildWorksheet, problemCounts } from './generator';
import { DEFAULT_SETTINGS, type Problem, type WorksheetSettings } from './types';

function settings(overrides: Partial<WorksheetSettings> = {}): WorksheetSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...overrides,
    weights: { ...(overrides.weights ?? DEFAULT_SETTINGS.weights) }
  };
}

function operationCount(problems: Problem[], operation: Problem['operation']): number {
  return problems.filter((problem) => problem.operation === operation).length;
}

function noCarry(left: number, right: number, digits: number): boolean {
  const a = String(left).padStart(digits, '0');
  const b = String(right).padStart(digits, '0');
  return [...a].every((digit, index) => Number(digit) + Number(b[index]) <= 9);
}

function noBorrow(left: number, right: number, digits: number): boolean {
  const a = String(left).padStart(digits, '0');
  const b = String(right).padStart(digits, '0');
  return [...a].every((digit, index) => Number(digit) >= Number(b[index]));
}

describe('worksheet generation', () => {
  it('creates a balanced 100-question sheet', () => {
    const worksheet = buildWorksheet(settings(), 12345);

    expect(worksheet.problems).toHaveLength(100);
    expect(operationCount(worksheet.problems, 'addition')).toBe(25);
    expect(operationCount(worksheet.problems, 'subtraction')).toBe(25);
    expect(operationCount(worksheet.problems, 'multiplication')).toBe(25);
    expect(operationCount(worksheet.problems, 'division')).toBe(25);
  });

  it('keeps default balanced worksheets in operation sections', () => {
    const worksheet = buildWorksheet(settings(), 12345);

    expect(worksheet.problems.slice(0, 25).every((problem) => problem.operation === 'addition')).toBe(true);
    expect(worksheet.problems.slice(25, 50).every((problem) => problem.operation === 'subtraction')).toBe(true);
    expect(worksheet.problems.slice(50, 75).every((problem) => problem.operation === 'multiplication')).toBe(true);
    expect(worksheet.problems.slice(75).every((problem) => problem.operation === 'division')).toBe(true);
  });

  it('normalizes arbitrary operation weights without losing questions', () => {
    expect(
      problemCounts({ addition: 1, subtraction: 2, multiplication: 1, division: 0 })
    ).toEqual({ addition: 25, subtraction: 50, multiplication: 25, division: 0 });
  });

  it('reproduces the same problems and code from the same seed and settings', () => {
    const first = buildWorksheet(settings(), 884422, '2026-08-03T00:00:00.000Z');
    const second = buildWorksheet(settings(), 884422, '2026-08-03T01:00:00.000Z');

    expect(second.code).toBe(first.code);
    expect(second.problems).toEqual(first.problems);
  });

  it('keeps division exact when the remainder percentage is zero', () => {
    const worksheet = buildWorksheet(
      settings({
        weights: { addition: 0, subtraction: 0, multiplication: 0, division: 100 },
        remainderPercent: 0
      }),
      9172
    );

    for (const problem of worksheet.problems) {
      expect(problem.remainder).toBeUndefined();
      expect(problem.left % problem.right).toBe(0);
      expect(problem.answer).toBe(problem.left / problem.right);
    }
  });

  it('uses the requested share of remainder questions', () => {
    const worksheet = buildWorksheet(
      settings({
        weights: { addition: 0, subtraction: 0, multiplication: 0, division: 100 },
        remainderPercent: 35
      }),
      4301
    );
    const withRemainders = worksheet.problems.filter(
      (problem) => typeof problem.remainder === 'number'
    );

    expect(withRemainders).toHaveLength(35);
    for (const problem of withRemainders) {
      expect(problem.left).toBe(problem.right * problem.answer + (problem.remainder ?? 0));
      expect(problem.remainder).toBeGreaterThan(0);
      expect(problem.remainder).toBeLessThan(problem.right);
    }
  });

  it('can include negative numbers in every operation type', () => {
    for (const operation of ['addition', 'subtraction', 'multiplication', 'division'] as const) {
      const worksheet = buildWorksheet(
        settings({
          allowNegative: true,
          remainderPercent: 0,
          weights: {
            addition: operation === 'addition' ? 100 : 0,
            subtraction: operation === 'subtraction' ? 100 : 0,
            multiplication: operation === 'multiplication' ? 100 : 0,
            division: operation === 'division' ? 100 : 0
          }
        }),
        20260806
      );

      expect(
        worksheet.problems.some(
          (problem) => problem.left < 0 || problem.right < 0 || problem.answer < 0
        )
      ).toBe(true);
    }
  });

  it('increases the dividend before increasing the divisor', () => {
    const levelThree = buildWorksheet(
      settings({
        difficulty: 3,
        weights: { addition: 0, subtraction: 0, multiplication: 0, division: 100 }
      }),
      7181
    );
    const levelFive = buildWorksheet(
      settings({
        difficulty: 5,
        weights: { addition: 0, subtraction: 0, multiplication: 0, division: 100 }
      }),
      7181
    );

    expect(levelThree.problems.every((problem) => problem.left >= 100 && problem.left <= 999)).toBe(true);
    expect(levelThree.problems.every((problem) => problem.right >= 2 && problem.right <= 9)).toBe(true);
    expect(levelFive.problems.every((problem) => problem.left >= 1000 && problem.left <= 9999)).toBe(true);
    expect(levelFive.problems.every((problem) => problem.right >= 10 && problem.right <= 99)).toBe(true);
  });

  it('respects no-carry and no-borrow practice', () => {
    const worksheet = buildWorksheet(
      settings({
        difficulty: 3,
        weights: { addition: 50, subtraction: 50, multiplication: 0, division: 0 },
        allowRegrouping: false,
        allowNegative: false
      }),
      5519
    );

    for (const problem of worksheet.problems) {
      if (problem.operation === 'addition') {
        expect(noCarry(problem.left, problem.right, 3)).toBe(true);
      }
      if (problem.operation === 'subtraction') {
        expect(noBorrow(problem.left, problem.right, 3)).toBe(true);
        expect(problem.answer).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
