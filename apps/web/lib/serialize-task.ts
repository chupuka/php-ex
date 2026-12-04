/**
 * Сериализация задачи/тестов для клиента.
 *
 * Правило безопасности: СКРЫТЫЕ тесты (`isOpen === false` / `is_open === false`)
 * НИКОГДА не уходят в браузер — ни `input`, ни `expected`, ни `got`.
 * Скрытый тест проверяется только на стороне judge. Клиент получает лишь
 * его номер `n`, флаг `is_open: false`, `status`/`ms` (для отрисовки маски).
 *
 * Используется и SSR (`/tasks/[id]`), и REST (`GET /api/tasks/[id]`),
 * и каналами вердикта (`/api/submissions/[id]`, `/api/submissions/[id]/stream`),
 * чтобы SSR и API не расходились.
 */

export interface PublicTest {
  n: number;
  is_open: boolean;
  /** Только для открытых тестов. */
  input?: unknown[];
  /** Только для открытых тестов. */
  expected?: unknown;
}

export interface PublicTestResult {
  n: number;
  is_open: boolean;
  status?: string;
  ms?: number;
  /** Только для открытых тестов. */
  input?: unknown[];
  /** Только для открытых тестов. */
  expected?: unknown;
  /** Только для открытых тестов. */
  got?: unknown;
}

/** Prisma-форма теста из `task.tests`. */
interface PrismaTestLike {
  n: number;
  isOpen: boolean;
  inputJson: unknown;
  expectedJson: unknown;
}

/** Тест задачи → безопасная форма для клиента. Скрытый тест без `input`/`expected`. */
export function serializeTestForClient(test: PrismaTestLike): PublicTest {
  if (!test.isOpen) {
    return { n: test.n, is_open: false };
  }
  return {
    n: test.n,
    is_open: true,
    input: test.inputJson as unknown[],
    expected: test.expectedJson,
  };
}

export function serializeTestsForClient(tests: PrismaTestLike[]): PublicTest[] {
  return tests.map(serializeTestForClient);
}

/**
 * Результат теста из вердикта judge (`testResultsJson`) → безопасная форма.
 * Скрытые тесты: убираем `input`/`expected`/`got`, оставляем `n`, `is_open`, `status`, `ms`.
 */
export function sanitizeTestResultsForClient(tests: unknown): PublicTestResult[] {
  if (!Array.isArray(tests)) return [];
  return tests.map((raw) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    const isOpen = Boolean(r.is_open);
    const base: PublicTestResult = {
      n: typeof r.n === "number" ? r.n : Number(r.n ?? 0),
      is_open: isOpen,
      status: typeof r.status === "string" ? r.status : undefined,
      ms: typeof r.ms === "number" ? r.ms : undefined,
    };
    if (!isOpen) return base;
    return {
      ...base,
      input: r.input as unknown[] | undefined,
      expected: r.expected,
      got: r.got,
    };
  });
}
