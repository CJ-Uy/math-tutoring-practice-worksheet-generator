import {
  DEFAULT_SETTINGS,
  DIFFICULTY_RULES,
  OPERATIONS,
  type HistoryEntry,
  type Operation,
  type OperationWeights,
  type Problem,
  type Worksheet,
  type WorksheetSettings
} from './types';

const SYMBOLS: Record<Operation, string> = {
  addition: '+',
  subtraction: '−',
  multiplication: '×',
  division: '÷'
};

type RandomSource = () => number;

function cloneSettings(settings: WorksheetSettings): WorksheetSettings {
  return {
    ...settings,
    weights: { ...settings.weights }
  };
}

function mulberry32(seed: number): RandomSource {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng: RandomSource, minimum: number, maximum: number): number {
  const low = Math.ceil(minimum);
  const high = Math.floor(maximum);
  return Math.floor(rng() * (high - low + 1)) + low;
}

function maybeNegative(value: number, settings: WorksheetSettings, rng: RandomSource): number {
  return settings.allowNegative && value !== 0 && rng() < 0.5 ? -value : value;
}

function shuffled<T>(items: T[], rng: RandomSource): T[] {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(rng, 0, index);
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }

  return copy;
}

function digitRange(digits: number, includeZero: boolean): [number, number] {
  if (digits === 1) {
    return [includeZero ? 0 : 1, 9];
  }

  return [10 ** (digits - 1), 10 ** digits - 1];
}

function hasNoCarry(left: number, right: number, digits: number): boolean {
  const a = String(left).padStart(digits, '0');
  const b = String(right).padStart(digits, '0');

  return [...a].every((digit, index) => Number(digit) + Number(b[index]) <= 9);
}

function hasNoBorrow(top: number, bottom: number, digits: number): boolean {
  const a = String(top).padStart(digits, '0');
  const b = String(bottom).padStart(digits, '0');

  return [...a].every((digit, index) => Number(digit) >= Number(b[index]));
}

function createAddition(settings: WorksheetSettings, rng: RandomSource): Omit<Problem, 'id'> {
  const digits = DIFFICULTY_RULES[settings.difficulty].addSubDigits;
  const [minimum, maximum] = digitRange(digits, settings.includeZero);
  let left = randomInt(rng, minimum, maximum);
  let right = randomInt(rng, minimum, maximum);

  if (!settings.allowRegrouping) {
    for (let attempt = 0; attempt < 100 && !hasNoCarry(left, right, digits); attempt += 1) {
      left = randomInt(rng, minimum, maximum);
      right = randomInt(rng, minimum, maximum);
    }
  }

  left = maybeNegative(left, settings, rng);
  right = maybeNegative(right, settings, rng);

  return {
    operation: 'addition',
    left,
    right,
    answer: left + right
  };
}

function createSubtraction(settings: WorksheetSettings, rng: RandomSource): Omit<Problem, 'id'> {
  const digits = DIFFICULTY_RULES[settings.difficulty].addSubDigits;
  const [minimum, maximum] = digitRange(digits, settings.includeZero);
  let first = randomInt(rng, minimum, maximum);
  let second = randomInt(rng, minimum, maximum);

  if (!settings.allowRegrouping) {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const top = Math.max(first, second);
      const bottom = Math.min(first, second);

      if (hasNoBorrow(top, bottom, digits)) break;
      first = randomInt(rng, minimum, maximum);
      second = randomInt(rng, minimum, maximum);
    }
  }

  const top = Math.max(first, second);
  const bottom = Math.min(first, second);
  const negative = settings.allowNegative && rng() < 0.35;

  const left = maybeNegative(negative ? bottom : top, settings, rng);
  const right = maybeNegative(negative ? top : bottom, settings, rng);

  return {
    operation: 'subtraction',
    left,
    right,
    answer: left - right
  };
}

function createMultiplication(settings: WorksheetSettings, rng: RandomSource): Omit<Problem, 'id'> {
  const [leftDigits, rightDigits] = DIFFICULTY_RULES[settings.difficulty].multiplicationDigits;
  const [leftMinimum, leftMaximum] = digitRange(leftDigits, settings.includeZero);
  const [rightMinimum, rightMaximum] = digitRange(rightDigits, settings.includeZero);
  const left = randomInt(rng, leftMinimum, leftMaximum);
  const right = randomInt(rng, rightMinimum, rightMaximum);

  const signedLeft = maybeNegative(left, settings, rng);
  const signedRight = maybeNegative(right, settings, rng);

  return {
    operation: 'multiplication',
    left: signedLeft,
    right: signedRight,
    answer: signedLeft * signedRight
  };
}

function dividendBounds(settings: WorksheetSettings): [number, number] {
  const [minimumDigits, maximumDigits] = DIFFICULTY_RULES[settings.difficulty].dividendDigits;
  const minimum = minimumDigits === 1 ? 1 : 10 ** (minimumDigits - 1);
  return [minimum, 10 ** maximumDigits - 1];
}

function createDivision(
  settings: WorksheetSettings,
  rng: RandomSource,
  requireRemainder: boolean
): Omit<Problem, 'id'> {
  const divisorDigits = DIFFICULTY_RULES[settings.difficulty].divisorDigits;
  const divisorMinimum = divisorDigits === 1 ? 2 : 10 ** (divisorDigits - 1);
  const divisorMaximum = 10 ** divisorDigits - 1;
  const [minimumDividend, maximumDividend] = dividendBounds(settings);

  for (let attempt = 0; attempt < 200; attempt += 1) {
    const right = randomInt(rng, divisorMinimum, divisorMaximum);
    const minimumQuotient = Math.max(1, Math.ceil(minimumDividend / right));
    const maximumQuotient = Math.floor(maximumDividend / right);

    if (maximumQuotient < minimumQuotient) continue;

    const answer = randomInt(rng, minimumQuotient, maximumQuotient);

    if (requireRemainder) {
      const remainder = randomInt(rng, 1, right - 1);
      const left = right * answer + remainder;

      if (left < minimumDividend || left > maximumDividend) continue;

      return {
        operation: 'division',
        left,
        right,
        answer,
        remainder
      };
    }

    const signedRight = requireRemainder ? right : maybeNegative(right, settings, rng);
    const signedAnswer = requireRemainder ? answer : maybeNegative(answer, settings, rng);

    return {
      operation: 'division',
      left: signedRight * signedAnswer,
      right: signedRight,
      answer: signedAnswer
    };
  }

  return {
    operation: 'division',
    left: requireRemainder ? 7 : 8,
    right: requireRemainder ? 2 : 2,
    answer: requireRemainder ? 3 : 4,
    ...(requireRemainder ? { remainder: 1 } : {})
  };
}

function createProblem(
  operation: Operation,
  settings: WorksheetSettings,
  rng: RandomSource,
  requireRemainder: boolean
): Omit<Problem, 'id'> {
  switch (operation) {
    case 'addition':
      return createAddition(settings, rng);
    case 'subtraction':
      return createSubtraction(settings, rng);
    case 'multiplication':
      return createMultiplication(settings, rng);
    case 'division':
      return createDivision(settings, rng, requireRemainder);
  }
}

function normalizedWeights(weights: OperationWeights): OperationWeights {
  const safe = Object.fromEntries(
    OPERATIONS.map((operation) => [operation, Math.max(0, Number(weights[operation]) || 0)])
  ) as OperationWeights;

  const total = OPERATIONS.reduce((sum, operation) => sum + safe[operation], 0);

  if (total === 0) {
    return { ...DEFAULT_SETTINGS.weights };
  }

  return safe;
}

export function problemCounts(weights: OperationWeights, totalProblems = 100): OperationWeights {
  const safe = normalizedWeights(weights);
  const totalWeight = OPERATIONS.reduce((sum, operation) => sum + safe[operation], 0);
  const raw = OPERATIONS.map((operation) => ({
    operation,
    exact: (safe[operation] / totalWeight) * totalProblems
  }));
  const counts = Object.fromEntries(
    raw.map(({ operation, exact }) => [operation, Math.floor(exact)])
  ) as OperationWeights;
  let remaining = totalProblems - OPERATIONS.reduce((sum, operation) => sum + counts[operation], 0);

  const ranked = [...raw].sort((a, b) => {
    const fractionDifference = (b.exact % 1) - (a.exact % 1);
    return fractionDifference || OPERATIONS.indexOf(a.operation) - OPERATIONS.indexOf(b.operation);
  });

  for (let index = 0; remaining > 0; index = (index + 1) % ranked.length) {
    counts[ranked[index].operation] += 1;
    remaining -= 1;
  }

  return counts;
}

function problemKey(problem: Omit<Problem, 'id'>): string {
  let left = problem.left;
  let right = problem.right;

  if (problem.operation === 'addition' || problem.operation === 'multiplication') {
    [left, right] = [Math.min(left, right), Math.max(left, right)];
  }

  return [problem.operation, left, right, problem.remainder ?? ''].join(':');
}

export function worksheetCode(seed: number, _settings: WorksheetSettings): string {
  return (seed >>> 0).toString(36).toUpperCase();
}

export function createSeed(): number {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  }

  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

export function buildWorksheet(
  inputSettings: WorksheetSettings,
  seed = createSeed(),
  createdAt = new Date().toISOString()
): Worksheet {
  const settings = cloneSettings(inputSettings);
  const rng = mulberry32(seed);
  const counts = problemCounts(settings.weights);
  let operations = OPERATIONS.flatMap((operation) =>
    Array.from({ length: counts[operation] }, () => operation)
  );

  if (settings.shuffle) operations = shuffled(operations, rng);

  const divisionCount = counts.division;
  const remainderCount = Math.round(
    divisionCount * Math.min(100, Math.max(0, settings.remainderPercent)) / 100
  );
  const remainderFlags = shuffled(
    Array.from({ length: divisionCount }, (_, index) => index < remainderCount),
    rng
  );
  let divisionIndex = 0;
  const seen = new Set<string>();

  const problems = operations.map((operation, index) => {
    const requireRemainder =
      operation === 'division' ? remainderFlags[divisionIndex++] ?? false : false;
    let problem = createProblem(operation, settings, rng, requireRemainder);

    if (settings.avoidDuplicates) {
      for (let attempt = 0; attempt < 160 && seen.has(problemKey(problem)); attempt += 1) {
        problem = createProblem(operation, settings, rng, requireRemainder);
      }
    }

    seen.add(problemKey(problem));
    return { ...problem, id: index + 1 };
  });

  return {
    code: worksheetCode(seed, settings),
    seed,
    settings,
    problems,
    createdAt
  };
}

export function worksheetFromHistory(entry: HistoryEntry): Worksheet {
  return buildWorksheet(entry.settings, entry.seed, entry.createdAt);
}

export function formatProblem(problem: Problem): string {
  return String(problem.left) + ' ' + SYMBOLS[problem.operation] + ' ' + String(problem.right);
}

export function formatAnswer(problem: Problem): string {
  const remainder =
    typeof problem.remainder === 'number' ? ' R ' + String(problem.remainder) : '';
  return String(problem.answer) + remainder;
}

export function operationLabel(operation: Operation): string {
  return operation.charAt(0).toUpperCase() + operation.slice(1);
}
