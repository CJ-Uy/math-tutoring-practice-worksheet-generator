export const OPERATIONS = ['addition', 'subtraction', 'multiplication', 'division'] as const;

export type Operation = (typeof OPERATIONS)[number];
export type Difficulty = 1 | 2 | 3 | 4 | 5;

export type OperationWeights = Record<Operation, number>;

export interface WorksheetSettings {
  title: string;
  difficulty: Difficulty;
  weights: OperationWeights;
  includeZero: boolean;
  allowNegative: boolean;
  allowRegrouping: boolean;
  avoidDuplicates: boolean;
  shuffle: boolean;
  inkSaver: boolean;
  remainderPercent: number;
}

export interface Problem {
  id: number;
  operation: Operation;
  left: number;
  right: number;
  answer: number;
  remainder?: number;
}

export interface Worksheet {
  code: string;
  seed: number;
  settings: WorksheetSettings;
  problems: Problem[];
  createdAt: string;
}

export interface HistoryEntry {
  code: string;
  seed: number;
  settings: WorksheetSettings;
  createdAt: string;
}

export interface DifficultyRule {
  name: string;
  description: string;
  addSubDigits: number;
  multiplicationDigits: [number, number];
  dividendDigits: [number, number];
  divisorDigits: number;
}

export const DIFFICULTY_RULES: Record<Difficulty, DifficultyRule> = {
  1: {
    name: 'Warm-up',
    description: 'Single-digit facts; division uses a 1-digit divisor and a 1–2 digit dividend.',
    addSubDigits: 1,
    multiplicationDigits: [1, 1],
    dividendDigits: [1, 2],
    divisorDigits: 1
  },
  2: {
    name: 'Steady',
    description: 'Two-digit addition and subtraction, 2 × 1 digit multiplication, and easy division.',
    addSubDigits: 2,
    multiplicationDigits: [2, 1],
    dividendDigits: [2, 2],
    divisorDigits: 1
  },
  3: {
    name: 'Stretch',
    description: 'Up to 3-digit arithmetic, 2 × 2 multiplication, and 3-digit dividends.',
    addSubDigits: 3,
    multiplicationDigits: [2, 2],
    dividendDigits: [3, 3],
    divisorDigits: 1
  },
  4: {
    name: 'Challenge',
    description: 'Larger products and dividends; divisors can now reach 2 digits.',
    addSubDigits: 3,
    multiplicationDigits: [3, 2],
    dividendDigits: [3, 3],
    divisorDigits: 2
  },
  5: {
    name: 'Mastery',
    description: 'Three-digit factors and 4-digit dividends with 2-digit divisors.',
    addSubDigits: 3,
    multiplicationDigits: [3, 3],
    dividendDigits: [4, 4],
    divisorDigits: 2
  }
};

export const DEFAULT_SETTINGS: WorksheetSettings = {
  title: 'Arithmetic Practice',
  difficulty: 2,
  weights: {
    addition: 25,
    subtraction: 25,
    multiplication: 25,
    division: 25
  },
  includeZero: false,
  allowNegative: false,
  allowRegrouping: true,
  avoidDuplicates: true,
  shuffle: false,
  inkSaver: false,
  remainderPercent: 0
};
