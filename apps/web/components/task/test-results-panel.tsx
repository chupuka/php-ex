"use client";

/* Панель тестов (вынесено из nx-task-layout). */
export interface TestRow {
  n: number;
  is_open: boolean;
  input?: unknown[];
  expected?: unknown;
  got?: unknown;
  status: string;
  ms?: number;
}

export interface TestStatusBadge {
  text: string;
  tone: string;
  spinning?: boolean;
  detail?: string;
  Icon?: React.ComponentType<{ size?: number; className?: string }>;
}

const STATUS_LABEL: Record<string, string> = {
  OK: "OK",
  FAIL: "FAIL",
  skipped: "пропущен",
  running: "выполняется",
};

export function TestResultsPanel({
  tests,
  formatValue,
  status,
}: {
  tests: TestRow[];
  formatValue: (value: unknown) => string;
  /** Компактный бейдж вердикта в шапке блока «Тесты». */
  status?: TestStatusBadge | null;
}) {
  return (
    <div className="nx-tests-mini nx-tests-card" aria-label="Результаты тестов">
      <div className="nx-panel-head">
        <h3>Тесты <span className="nx-num">{tests.length}</span></h3>
        {status ? (
          <span className={`nx-tests-status nx-tone-${status.tone}`} role="status" title={status.detail}>
            {status.Icon ? <status.Icon size={12} className={status.spinning ? "nx-spin" : undefined} /> : <span className="nx-tests-status__dot" aria-hidden="true" />}
            <span className="nx-tests-status__text">{status.text}</span>
          </span>
        ) : null}
      </div>
      <div className="nx-table-scroll" role="region" aria-label="Результаты тестов" tabIndex={0}>
        <table className="nx-tests-table">
          <thead><tr><th>№</th><th>Вход</th><th>Ожидание</th><th>Получено</th><th>Статус</th><th>мс</th></tr></thead>
          <tbody>
            {tests.map((test) => {
              const hidden = !test.is_open;
              const statusText = STATUS_LABEL[test.status] ?? "ожидает";
              return (
                <tr key={test.n} style={{ "--test-index": test.n - 1 } as React.CSSProperties}>
                  <td className="nx-num">{test.n}</td>
                  <td>{hidden ? <span className="nx-test-hidden">скрытый тест</span> : <code className="nx-test-value">{formatValue(test.input)}</code>}</td>
                  <td>{hidden ? <span className="nx-test-hidden">скрытый тест</span> : <code className="nx-test-value">{formatValue(test.expected)}</code>}</td>
                  <td>{hidden || test.got === undefined ? <span className="nx-test-hidden">—</span> : <code className="nx-test-value">{formatValue(test.got)}</code>}</td>
                  <td className={`nx-status-${test.status.toLowerCase()}`}>{statusText}</td>
                  <td className="nx-num">{test.ms ?? "—"}</td>
                </tr>
              );
            })}
            {tests.length === 0 ? <tr><td colSpan={6} className="nx-empty-cell">Тесты появятся после проверки.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
