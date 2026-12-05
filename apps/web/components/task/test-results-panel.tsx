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

const STATUS_LABEL: Record<string, string> = {
  OK: "OK",
  FAIL: "FAIL",
  skipped: "пропущен",
  running: "выполняется",
};

export function TestResultsPanel({
  tests,
  formatValue,
}: {
  tests: TestRow[];
  formatValue: (value: unknown) => string;
}) {
  return (
    <div className="nx-tests-mini nx-tests-card" aria-label="Результаты тестов">
      <div className="nx-panel-head"><h3>Тесты</h3><span className="nx-num">{tests.length}</span></div>
      <div className="nx-table-scroll" role="region" aria-label="Результаты тестов" tabIndex={0}>
        <table className="nx-tests-table">
          <thead><tr><th>№</th><th>Вход</th><th>Ожидание</th><th>Получено</th><th>Статус</th><th>мс</th></tr></thead>
          <tbody>
            {tests.map((test) => {
              const hidden = !test.is_open;
              const status = STATUS_LABEL[test.status] ?? "ожидает";
              return (
                <tr key={test.n} style={{ "--test-index": test.n - 1 } as React.CSSProperties}>
                  <td className="nx-num">{test.n}</td>
                  <td>{hidden ? "•••" : formatValue(test.input)}</td>
                  <td>{hidden ? "•••" : formatValue(test.expected)}</td>
                  <td>{hidden ? "•••" : formatValue(test.got)}</td>
                  <td className={`nx-status-${test.status.toLowerCase()}`}>{status}</td>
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
