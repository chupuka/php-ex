"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sound } from "@/lib/sound";
import { mockJudge, offlineSaveTask, offlineTask } from "@/lib/static-store";
import { safeFetch, safeResponse } from "@/lib/api";

/* =====================================================================
 * use-task-runner — управление отправкой решения, SSE-стримом вердикта
 * и черновиками. Вынесено из components/task/task-workspace.tsx.
 * ===================================================================*/

export interface SubmissionPayload {
  status: string;
  verdict: string | null;
  ms: number | null;
  rating_delta?: number | null;
  msg: string | null;
  tests: TestResult[];
}

export interface TestResult {
  n: number;
  is_open: boolean;
  input?: unknown[];
  expected?: unknown;
  got?: unknown;
  /** Псевдонимы для демо-режима: UI и сервер используют OK/FAIL. */
  actual?: unknown;
  timeMs?: number;
  status: "pending" | "running" | "OK" | "FAIL" | "passed" | "failed" | "skipped";
  ms?: number;
}

export interface Solution {
  title: string;
  code: string;
  note: string;
}

export interface HintState {
  level: number;
  cost: number;
  purchased: boolean;
  text: string | null;
}

export interface TaskRunnerInput {
  id: number;
  authenticated: boolean;
  /** Стартовый код: template либо восстановленный черновик. */
  initialCode: string;
  /** Шаблон для сброса. */
  template: string;
  /** Задача уже решена (для бонусов totalSolved/streak). */
  solved: boolean;
  /** Стартовые эталоны из статического снимка. */
  initialSolutions?: Solution[];
  totalSolved: number;
  streak: number;
  rating: number;
  /** Вызывается, если гость упёрся в лимит бесплатных проверок. */
  onGuestBlocked?: () => void;
}

export interface TaskRunner {
  code: string;
  setCode: (code: string) => void;
  draftState: string;
  running: boolean;
  result: SubmissionPayload | null;
  error: string | null;
  verdict: string | null;
  okCount: number;
  solved: boolean;
  totalSolved: number;
  streak: number;
  rating: number;
  setRating: (update: number | ((current: number) => number)) => void;
  solutions: Solution[];
  setSolutions: (solutions: Solution[]) => void;
  submit: () => void;
  reset: () => void;
}

/** Конечный дедлайн REST-fallback: не крутим спиннер вечно, если SSE недоступен. */
const POLL_DEADLINE_MS = 60_000;

export function useTaskRunner(input: TaskRunnerInput): TaskRunner {
  const { id, authenticated, initialCode, template, solved: initialSolved, onGuestBlocked } = input;

  const [code, setCode] = useState(initialCode);
  const [draftState, setDraftState] = useState(authenticated ? "Черновик сохранён" : "");
  const [running, setRunning] = useState(false);
  const [submissionId, setSubmissionId] = useState<number | null>(null);
  const [result, setResult] = useState<SubmissionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [solutions, setSolutions] = useState<Solution[]>(input.initialSolutions ?? []);
  const [solved, setSolved] = useState(initialSolved);
  const [totalSolved, setTotalSolved] = useState(input.totalSolved);
  const [streak, setStreak] = useState(input.streak);
  const [rating, setRating] = useState(input.rating);

  const lockRef = useRef(false);
  const finishedRef = useRef(false);
  const deltaAppliedRef = useRef(false);
  const tickedRef = useRef<Set<number>>(new Set());
  const skipDraftRef = useRef(true);
  const draftKey = `draft:task:${id}`;

  /* ---- черновики: восстановление из localStorage + автосохранение ---- */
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
    if (!authenticated) return;
    setDraftState("Сохранение…");
    const timer = window.setTimeout(async () => {
      window.localStorage.setItem(draftKey, code);
      try {
        await safeResponse(`/api/tasks/${id}/draft`, null, {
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
  }, [code, id, authenticated, draftKey]);

  /* ---- фоновая подсветка вердикта (тон mesh) ---- */
  const verdict = result?.verdict ?? null;
  useEffect(() => {
    document.body.dataset.verdict = verdict ?? "";
    return () => { delete document.body.dataset.verdict; };
  }, [verdict]);

  const finish = useCallback(async (nextVerdict: string | null) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setRunning(false);
    lockRef.current = false;
    if (nextVerdict === "AC") {
      setSolved(true);
      setTotalSolved((current) => (initialSolved ? current : current + 1));
      setStreak((current) => Math.max(1, current + 1));
      try {
        const body = await safeFetch<{ items: Solution[] } | null>(`/api/tasks/${id}/solutions`, null);
        if (body?.items) setSolutions(body.items);
      } catch {
        // решения необязательны
      }
    }
  }, [id, initialSolved]);

  /* ---- SSE-стрим вердикта + REST-fallback ---- */
  useEffect(() => {
    if (submissionId === null) return;
    let source: EventSource | null = null;
    let pollTimer: number | null = null;
    let stopped = false;

    const apply = (payload: SubmissionPayload) => {
      setResult(payload);
      for (const test of payload.tests ?? []) {
        if (test.status === "OK" && !tickedRef.current.has(test.n)) {
          tickedRef.current.add(test.n);
          window.setTimeout(() => sound.testTick(), (test.n - 1) * 60);
        }
      }
      if (payload.status === "done" && !deltaAppliedRef.current && payload.rating_delta) {
        deltaAppliedRef.current = true;
        setRating((current) => current + payload.rating_delta!);
      }
      if (payload.status === "done") {
        stopped = true;
        stopChannels();
        if (payload.verdict === "AC") sound.success();
        else if (payload.verdict === "WA" || payload.verdict === "CE") sound.failure();
        void finish(payload.verdict);
      }
    };

    const stopChannels = () => {
      source?.close();
      source = null;
      if (pollTimer) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    // Терминальный сбой проверки: гасим спиннер, снимаем блокировку отправки.
    const fail = (message: string) => {
      if (stopped) return;
      stopped = true;
      stopChannels();
      setError(message);
      setRunning(false);
      lockRef.current = false;
    };

    // Fallback при обрыве SSE: REST-опрос с конечным дедлайном. Один активный
    // канал за раз — SSE закрывается до старта опроса, дублей apply не будет.
    const startPolling = () => {
      if (pollTimer !== null || stopped) return;
      const deadline = Date.now() + POLL_DEADLINE_MS;
      pollTimer = window.setInterval(async () => {
        if (Date.now() >= deadline) {
          fail("Проверка не завершилась, обновите страницу позже");
          return;
        }
        try {
          const response = await safeResponse<SubmissionPayload | null>(`/api/submissions/${submissionId}`, null);
          if (response.status === 404) {
            fail("Отправка не найдена");
            return;
          }
          if (response.ok && response.data) apply(response.data);
        } catch {
          // следующий тик повторит запрос
        }
      }, 500);
    };

    source = new EventSource(`/api/submissions/${submissionId}/stream`);
    source.addEventListener("test_done", (event) => apply(JSON.parse((event as MessageEvent).data) as SubmissionPayload));
    source.addEventListener("verdict", (event) => apply(JSON.parse((event as MessageEvent).data) as SubmissionPayload));
    // SSE `event: error` от сервера приходит как MessageEvent с data; родная
    // сетевая ошибка EventSource — Event без data. Второе — повод для polling,
    // первое — терминальный сбой, который нельзя игнорировать.
    source.addEventListener("error", (event) => {
      const data = (event as MessageEvent).data as string | undefined;
      if (typeof data !== "string" || data.length === 0) return;
      let message = "Ошибка проверки";
      try {
        message = (JSON.parse(data) as { message?: string }).message ?? message;
      } catch {
        // не-JSON — оставляем общий текст
      }
      fail(message);
    });
    source.onerror = () => {
      if (stopped) return;
      source?.close();
      source = null;
      startPolling();
    };

    return () => {
      stopped = true;
      stopChannels();
    };
  }, [submissionId, finish]);

  /* ---- отправка решения ---- */
  const submit = useCallback(async () => {
    if (lockRef.current || running) return;
    lockRef.current = true;
    finishedRef.current = false;
    deltaAppliedRef.current = false;
    tickedRef.current.clear();
    sound.unlock();
    sound.submit();
    setRunning(true);
    setError(null);
    setResult(null);

    try {
      type SubmitBody = { submission_id?: number; error?: { code?: string; message?: string }; guestUsed?: number };
      const response = await safeResponse<SubmitBody | null>(
        "/api/submissions", null,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task_id: id, code }) },
      );
      const body = response.data;
      if (!body) {
        // GitHub Pages: бэкенда нет — локальная имитация проверки с полным
        // каскадом тестов, звуком и видимым вердиктом (как у серверного SSE).
        const task = offlineTask(id);
        const verdict = await mockJudge(
          task ?? {
            id, title: `Задача ${id}`, module: "", difficulty: 1, description: "",
            startedCount: 0, solvedCount: 0, signature: "", tests: [], solutions: [],
          },
          code,
        );
        const payload: SubmissionPayload = {
          status: "done",
          verdict: verdict.verdict,
          ms: verdict.ms,
          rating_delta: null,
          msg: verdict.stderr || (verdict.verdict === "AC" ? "Решение принято" : "Проверка завершена"),
          tests: verdict.tests.map((test, index) => ({
            n: test.n,
            is_open: test.is_open,
            input: test.input,
            expected: test.expected,
            got: test.got ?? test.actual,
            actual: test.actual,
            timeMs: test.timeMs,
            status: test.status,
            ms: test.ms,
          })),
        };
        setResult(payload);
        for (const test of payload.tests) {
          if (test.status === "OK" && !tickedRef.current.has(test.n)) {
            tickedRef.current.add(test.n);
            window.setTimeout(() => sound.testTick(), (test.n - 1) * 60);
          }
        }
        if (verdict.verdict === "AC") {
          offlineSaveTask(id);
          sound.success();
        } else if (verdict.verdict === "WA" || verdict.verdict === "CE") {
          sound.failure();
        }
        window.dispatchEvent(new Event("php-ex:auth-changed"));
        await finish(verdict.verdict);
        return;
      }
      if (response.status === 403 && body.error?.code === "GUEST_LIMIT") {
        onGuestBlocked?.();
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
  }, [code, id, running, finish, onGuestBlocked]);

  const reset = useCallback(() => {
    // Удержание 550 мс само является подтверждением — лишний confirm
    // заставлял пользователя дважды подтверждать одно и то же действие.
    setCode(template);
    window.localStorage.removeItem(draftKey);
    if (authenticated) {
      void safeResponse(`/api/tasks/${id}/draft`, null, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: template }),
      });
    }
    setResult(null);
    setSubmissionId(null);
  }, [template, draftKey, authenticated, id]);

  const okCount = (result?.tests ?? []).filter((test) => test.status === "OK" || test.status === "passed").length;

  return {
    code,
    setCode,
    draftState,
    running,
    result,
    error,
    verdict,
    okCount,
    solved,
    totalSolved,
    streak,
    rating,
    setRating,
    solutions,
    setSolutions,
    submit: () => void submit(),
    reset,
  };
}
