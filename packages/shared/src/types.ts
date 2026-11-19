/** Общие DTO контракта judge и API (§7.3, §9 PRD). */
export type SubmissionStatus = "queued" | "running" | "done";

export interface TestCaseDTO {
  n: number;
  is_open: boolean;
  input: unknown[];
  expected?: unknown;
}

export interface TestResultDTO {
  n: number;
  is_open: boolean;
  input: unknown[];
  expected?: unknown;
  got?: unknown;
  status: "pending" | "running" | "OK" | "FAIL" | "skipped";
  ms?: number;
}

export interface SubmissionResultDTO {
  status: SubmissionStatus;
  verdict: string | null;
  ms: number | null;
  /** Дельта рейтинга за эту отправку: 10 × сложность только при первой AC. */
  rating_delta: number | null;
  msg: string | null;
  tests: TestResultDTO[];
}

export interface HarnessOK {
  ok: true;
  value: unknown;
  stdout: string;
  stderr: string;
  ms: number;
}

export interface HarnessError {
  ok: false;
  error: string;
  stdout: string;
  stderr: string;
  ms: number;
}

export type HarnessResult = HarnessOK | HarnessError;

export const STARS_BY_MODULE = {
  M0: 1, M1: 1, M2: 2, M3: 2, M4: 2, M5: 3, M6: 3, M7: 4,
} as const;
