"use client";

import { Check, Clock, Cpu, Loader2, Play, RotateCcw, X, AlertTriangle, Lightbulb } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CodeEditor } from "@/components/editor/code-editor";
import { GuestLimitDialog } from "@/components/auth/guest-limit-dialog";
import { sound } from "@/lib/sound";
import { useKeyboardInset } from "@/lib/use-keyboard-inset";

interface TaskData {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  solvedPercent: number;
  statementHtml: string;
  signature: string;
  template: string;
  initialCode: string;
  tests: Array<{ n: number; is_open: boolean; input: unknown[]; expected?: unknown }>;
  limits: string;
  solved: boolean;
  authenticated: boolean;
  isGuest: boolean;
  guestUsed: number;
  guestLimit: number;
  guestBlocked: boolean;
  rating: number;
  hints: Array<{ level: number; cost: number; purchased: boolean; text: string | null }>;
}

interface TestResult {
  n: number;
  is_open: boolean;
  input: unknown[];
  expected?: unknown;
  got?: unknown;
  status: "pending" | "running" | "OK" | "FAIL" | "skipped";
  ms?: number;
}

interface SubmissionPayload {
  status: string;
  verdict: string | null;
  ms: number | null;
  rating_delta?: number | null;
  msg: string | null;
  tests: TestResult[];
}

interface Solution {
  title: string;
  code: string;
  note: string;
}

interface HintState {
  level: number;
  cost: number;
  purchased: boolean;
  text: string | null;
}

const VERDICT_UI: Record<string, { title: string; icon: typeof Check; tone: string }> = {
  AC: { title: "Решение принято", icon: Check, tone: "success" },
  WA: { title: "Неверный ответ", icon: X, tone: "danger" },
  CE: { title: "Ошибка синтаксиса", icon: AlertTriangle, tone: "warning" },
  RE: { title: "Ошибка выполнения", icon: AlertTriangle, tone: "runtime" },
  TLE: { title: "Превышен лимит времени", icon: Clock, tone: "runtime" },
  ML: { title: "Превышен лимит памяти", icon: Cpu, tone: "runtime" },
};

const formatValue = (value: unknown) => (value === undefined ? "—" : JSON.stringify(value));

export function TaskWorkspace({ data }: { data: TaskData }) {
  useKeyboardInset();
  const [code, setCode] = useState(data.initialCode);
  const [draftState, setDraftState] = useState(data.authenticated ? "Черновик сохранён" : "");
  const [running, setRunning] = useState(false);
  const [submissionId, setSubmissionId] = useState<number | null>(null);
  const [result, setResult] = useState<SubmissionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [solutions, setSolutions] = useState<Solution[]>([]);
  const [solved, setSolved] = useState(data.solved);
  const [rating, setRating] = useState(data.rating);
  const [hints, setHints] = useState<HintState[]>(data.hints);
  const [confirmLevel, setConfirmLevel] = useState<number | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [guestDialog, setGuestDialog] = useState(data.guestBlocked);
  const lockRef = useRef(false);
  const finishedRef = useRef(false);
  const deltaAppliedRef = useRef(false);
  const tickedRef = useRef<Set<number>>(new Set());
  const skipDraftRef = useRef(true);
  const draftKey = `draft:task:${data.id}`;

  useEffect(() => {
    const stored = window.localStorage.getItem(draftKey);
    if (stored !== null) {
      setCode(stored);
      setDraftState("Черновик восстановлен");
    }
  }, [draftKey]);

  useEffect(() => {
    if (skipDraftRef.current) {
      skipDraftRef.current = false;
      return;
    }
    if (!data.authenticated) return;
    setDraftState("Сохранение…");
    const timer = window.setTimeout(async () => {
      window.localStorage.setItem(draftKey, code);
      try {
        await fetch(`/api/tasks/${data.id}/draft`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        setDraftState("Черновик сохранён");
      } catch {
        setDraftState("Черновик сохранён локально");
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [code, data.id, data.authenticated, draftKey]);

  const finish = useCallback(async (verdict: string | null) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setRunning(false);
    lockRef.current = false;
    if (verdict === "AC") setSolved(true);
    if (verdict === "AC") {
      try {
        const response = await fetch(`/api/tasks/${data.id}/solutions`);
        if (response.ok) {
          const body = (await response.json()) as { items: Solution[] };
          setSolutions(body.items);
        }
      } catch {
        setSolutions([]);
      }
    }
  }, [data.id]);

  useEffect(() => {
    if (submissionId === null) return;
    let source: EventSource | null = null;
    let pollTimer: number | null = null;

    const apply = (payload: SubmissionPayload) => {
      setResult(payload);
      // Звук только на экране задачи: тик по каждому новому пройденному тесту.
      for (const test of payload.tests ?? []) {
        if (test.status === "OK" && !tickedRef.current.has(test.n)) {
          tickedRef.current.add(test.n);
          sound.testTick();
        }
      }
      if (payload.status === "done" && !deltaAppliedRef.current && payload.rating_delta) {
        deltaAppliedRef.current = true;
        setRating((current) => current + payload.rating_delta!);
      }
      if (payload.status === "done") {
        source?.close();
        if (pollTimer) window.clearInterval(pollTimer);
        if (payload.verdict === "AC") sound.success();
        else if (payload.verdict === "WA" || payload.verdict === "CE") sound.failure();
        void finish(payload.verdict);
      }
    };

    const startPolling = () => {
      if (pollTimer) return;
      pollTimer = window.setInterval(async () => {
        try {
          const response = await fetch(`/api/submissions/${submissionId}`);
          if (response.ok) apply((await response.json()) as SubmissionPayload);
        } catch {
          // следующий тик повторит запрос
        }
      }, 500);
    };

    source = new EventSource(`/api/submissions/${submissionId}/stream`);
    source.addEventListener("test_done", (event) => apply(JSON.parse((event as MessageEvent).data) as SubmissionPayload));
    source.addEventListener("verdict", (event) => apply(JSON.parse((event as MessageEvent).data) as SubmissionPayload));
    source.onerror = () => {
      source?.close();
      startPolling();
    };

    return () => {
      source?.close();
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [submissionId, finish]);

  const submit = useCallback(async () => {
    if (lockRef.current || running) return;
    lockRef.current = true;
    finishedRef.current = false;
    deltaAppliedRef.current = false;
    tickedRef.current.clear();
    sound.unlock(); // жест пользователя — единственное место создания AudioContext
    sound.submit();
    setRunning(true);
    setError(null);
    setResult(null);
    setSolutions([]);
    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task_id: data.id, code }),
      });
      const body = (await response.json()) as { submission_id?: number; error?: { code?: string; message?: string }; guestUsed?: number };
      if (response.status === 403 && body.error?.code === "GUEST_LIMIT") {
        setGuestDialog(true);
        setRunning(false);
        lockRef.current = false;
        return;
      }
      if (!response.ok || !body.submission_id) {
        throw new Error(body.error?.message ?? "Не удалось отправить решение");
      }
      setSubmissionId(body.submission_id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ошибка отправки");
      setRunning(false);
      lockRef.current = false;
    }
  }, [code, data.id, running]);

  const openHint = (hint: HintState) => {
    if (hint.purchased) {
      setHints((items) => items.map((item) => item.level === hint.level ? { ...item, text: item.text ?? "Подсказка уже открыта." } : item));
      return;
    }
    setConfirmLevel(hint.level);
  };

  const confirmHint = async () => {
    const level = confirmLevel;
    if (level === null || hintBusy) return;
    const hint = hints.find((item) => item.level === level);
    if (!hint) return;
    setHintBusy(true);
    try {
      const response = await fetch(`/api/tasks/${data.id}/hints/${level}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const body = (await response.json()) as { text?: string; delta?: number; rating?: number };
      if (!response.ok || body.text === undefined) throw new Error("Не удалось открыть подсказку");
      setRating(body.rating ?? rating);
      setHints((items) => items.map((item) => item.level === level
        ? { ...item, purchased: true, text: body.text ?? null }
        : item));
      setConfirmLevel(null);
    } catch {
      setConfirmLevel(null);
    } finally {
      setHintBusy(false);
    }
  };

  const reset = () => {
    if (!window.confirm("Сбросить решение к шаблону?")) return;
    setCode(data.template);
    window.localStorage.removeItem(draftKey);
    if (data.authenticated) {
      void fetch(`/api/tasks/${data.id}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: data.template }),
      });
    }
    setResult(null);
    setSubmissionId(null);
    setSolutions([]);
  };

  const rows = data.tests.map((test) => {
    const live = result?.tests.find((item) => item.n === test.n);
    return {
      n: test.n,
      is_open: test.is_open,
      input: test.input,
      expected: test.expected,
      got: live?.got,
      status: live?.status ?? "pending",
      ms: live?.ms,
    };
  });

  const verdict = result?.verdict ?? null;
  const verdictUi = verdict ? VERDICT_UI[verdict] : undefined;
  const BannerIcon = running ? Loader2 : verdictUi?.icon ?? Play;
  const bannerTone = running ? "running" : verdictUi?.tone ?? "idle";
  const bannerTitle = running
    ? "Проверка выполняется"
    : verdictUi?.title ?? (error ? "Ошибка отправки" : "Готово к проверке");
  const bannerText = error
    ? error
    : running
      ? `Задача ${data.id} · ${data.limits}`
      : verdict === "AC"
        ? `6 из ${data.tests.length} тестов пройдено${
            data.isGuest || !result?.rating_delta ? "" : ` · +${result.rating_delta} рейтинга`
          }`
        : verdict
          ? result?.msg ?? "Проверка завершена"
          : "Отправьте решение: Ctrl+Enter или кнопка ниже.";

  return (
    <div className="container page-grid task-page" style={{ paddingBlockStart: "calc(var(--nav-h) + 24px)", paddingBlockEnd: 48 }}>
      <div>
        <div className="meta">
          <Link href="/tasks" style={{ color: "var(--muted)" }}>Задачи</Link>
          <span className="sep">/</span>
          <span>{data.module}</span>
          <span className="sep">/</span>
          <span>№ {data.id}</span>
        </div>
        <h1 style={{ fontSize: 28, marginBlock: "10px 6px" }}>{data.title}</h1>
        <p className="meta">сложность {data.difficulty} · решено {data.solvedPercent}% · {data.limits}</p>

        <div className="task-columns">
          <section className="task-statement" aria-label="Условие задачи">
            <div className="panel-title">Условие</div>
            <div className="markdown" dangerouslySetInnerHTML={{ __html: data.statementHtml }} />
            <div className="panel-title" style={{ marginBlockStart: 18 }}>Сигнатура</div>
            <pre className="signature mono">{data.signature}</pre>
            <div className="panel-title" style={{ marginBlockStart: 18 }}>Открытые тесты</div>
            <table className="task-table">
              <caption className="sr-only">Открытые тесты с входом и ожидаемым результатом</caption>
              <thead><tr><th scope="col">№</th><th scope="col">Вход</th><th scope="col">Ожидание</th></tr></thead>
              <tbody>
                {data.tests.filter((test) => test.is_open).map((test) => (
                  <tr key={test.n}>
                    <td className="num">{test.n}</td>
                    <td className="mono">{formatValue(test.input)}</td>
                    <td className="mono">{formatValue(test.expected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="panel-title" style={{ marginBlockStart: 18 }}>Подсказки</div>
            {data.isGuest ? (
              <p className="meta">Подсказки доступны после входа в аккаунт.</p>
            ) : (
              <div className="hint-list" style={{ marginBlockStart: 8 }}>
              {hints.map((hint) => (
                <div className="hint-item" key={hint.level}>
                  <button type="button" className="btn btn-outline" onClick={() => openHint(hint)} disabled={hintBusy}>
                    <Lightbulb aria-hidden="true" />
                    Подсказка {hint.level} · {hint.purchased ? "открыта" : `−${hint.cost}`}
                  </button>
                  {hint.text ? <p className="hint-text">{hint.text}</p> : null}
                </div>
              ))}
              {confirmLevel !== null ? (
                <div className="hint-confirm" role="group" aria-label="Подтверждение списания">
                  <span>Списать {hints.find((item) => item.level === confirmLevel)?.cost} очков?</span>
                  <button type="button" className="btn btn-primary" onClick={confirmHint} disabled={hintBusy}>Да, показать</button>
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirmLevel(null)} disabled={hintBusy}>Отмена</button>
                </div>
              ) : null}
              </div>
            )}
            <p className="meta" style={{ marginBlockStart: 14 }}>{data.limits}</p>
          </section>

          <section className="task-editor-column" aria-label="Решение и проверка">
            <div className="editor-shell">
              <div className="editor-head">
                <span className="mono">task_{data.id}.php</span>
                <span className="meta" style={{ marginInlineStart: "auto" }}>{draftState}</span>
              </div>
              <div className="editor-body">
                <CodeEditor value={code} onChange={setCode} onSubmit={submit} />
              </div>
              <div className="editor-foot">
                <button type="button" className="btn btn-primary" onClick={submit} disabled={running}>
                  {running ? <Loader2 aria-hidden="true" /> : <Play aria-hidden="true" />}
                  {data.guestBlocked ? "Нужен аккаунт" : running ? "Проверка…" : "Проверить"}
                </button>
                <button type="button" className="btn btn-outline" onClick={reset}>
                  <RotateCcw aria-hidden="true" />Сброс
                </button>
                <span className="rating-chip">рейтинг {rating > 0 ? `+${rating}` : rating}</span>
                <span className="meta">Ctrl+Enter — проверить · Ctrl+M — выйти из редактора Tab-ом</span>
              </div>
            </div>

            <div className={`verdict-banner tone-${bannerTone}`} aria-live="polite" role="status">
              <span className="verdict-banner-icon"><BannerIcon aria-hidden="true" /></span>
              <div>
                <strong>{bannerTitle}{verdict ? ` · ${verdict}` : ""}</strong>
                <span>{bannerText}</span>
              </div>
            </div>

            <div className="table-panel" style={{ marginBlockStart: 12 }}>
              <div className="table-scroll" role="region" aria-label="Результаты тестов" tabIndex={0}>
                <table className="task-table tests-table">
                  <caption className="sr-only">Результаты тестов</caption>
                  <thead>
                    <tr>
                      <th scope="col">№</th><th scope="col">Вход</th><th scope="col">Ожидание</th>
                      <th scope="col">Получено</th><th scope="col">Статус</th><th scope="col">мс</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const hidden = !row.is_open && verdict !== "AC";
                      const showDiff = row.status === "FAIL" && row.is_open;
                      return (
                        <tr key={row.n}>
                          <td className="num">{row.n}</td>
                          <td className="mono">{formatValue(row.input)}</td>
                          <td className={`mono ${showDiff ? "diff-expected" : ""}`}>
                            {hidden ? "•••" : formatValue(row.expected)}
                          </td>
                          <td className={`mono ${showDiff ? "diff-got" : ""}`}>
                            {hidden ? "•••" : formatValue(row.got)}
                          </td>
                          <td>
                            <span className={`test-status status-${row.status.toLowerCase()}`}>
                              {row.status === "pending" ? "ожидает" : row.status === "running" ? "выполняется" : row.status === "skipped" ? "пропущен" : row.status === "OK" ? "OK" : "FAIL"}
                            </span>
                          </td>
                          <td className="num">{row.ms ?? "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {verdict === "AC" ? (
              <section className="solutions-block" aria-label="Решения сообщества">
                <div className="panel-title" style={{ marginBlockStart: 20 }}>Решения</div>
                {solutions.length === 0 ? <p className="meta">Загрузка эталонов…</p> : solutions.map((solution) => (
                  <article className="solution-item" key={solution.title}>
                    <h3 style={{ fontSize: 14 }}>{solution.title}</h3>
                    <p className="meta">{solution.note}</p>
                    <pre className="signature mono">{solution.code}</pre>
                  </article>
                ))}
              </section>
            ) : null}
          </section>
        </div>
      </div>

      <aside aria-label="Сводка по задаче">
        <div className="card card-pad">
          <div className="sidebar-title">Прогресс</div>
          <ul className="sidebar-list">
            <li><span>Задача</span><span>{data.id} / 40</span></li>
            <li><span>Модуль</span><span>{data.module}</span></li>
            <li><span>Решили</span><span>{data.solvedPercent}%</span></li>
            <li><span>Статус</span><span>{solved ? "решена" : "не решена"}</span></li>
          </ul>
        </div>
      </aside>

      <GuestLimitDialog
        open={guestDialog}
        guestUsed={data.guestUsed}
        guestLimit={data.guestLimit}
        onDismiss={() => setGuestDialog(false)}
      />
    </div>
  );
}
