"use client";

import { Check, Clock, Cpu, Loader2, Play, AlertTriangle, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { NxTaskLayout } from "@/components/nx/nx-task-layout";
import { GuestLimitDialog } from "@/components/auth/guest-limit-dialog";
import { sound } from "@/lib/sound";
import { useKeyboardInset } from "@/lib/use-keyboard-inset";
import type { PublicTest } from "@/lib/serialize-task";
import { mockJudge, offlineSaveTask } from "@/lib/offline";

export interface TaskModuleNav {
  slug: string;
  title: string;
  idx: number;
  total: number;
  solved: number;
}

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
  tests: PublicTest[];
  limits: string;
  solved: boolean;
  authenticated: boolean;
  isGuest: boolean;
  guestUsed: number;
  guestLimit: number;
  guestBlocked: boolean;
  rating: number;
  hints: Array<{ level: number; cost: number; purchased: boolean; text: string | null }>;
  solutions?: Array<{ title: string; code: string; note: string }>;
  modules: TaskModuleNav[];
  totalSolved: number;
  totalTasks: number;
  streak: number;
  profileHref: string;
  profileNick: string;
}

interface TestResult {
  n: number;
  is_open: boolean;
  input?: unknown[];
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

/** Конечный дедлайн REST-fallback: не крутим спиннер вечно, если SSE недоступен. */
const POLL_DEADLINE_MS = 60_000;

export function TaskWorkspace({ data }: { data: TaskData }) {
  useKeyboardInset();
  const [code, setCode] = useState(data.initialCode);
  const [draftState, setDraftState] = useState(data.authenticated ? "Черновик сохранён" : "");
  const [running, setRunning] = useState(false);
  const [submissionId, setSubmissionId] = useState<number | null>(null);
  const [result, setResult] = useState<SubmissionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [solutions, setSolutions] = useState<Solution[]>(data.solutions ?? []);
  const [solved, setSolved] = useState(data.solved);
  const [totalSolved, setTotalSolved] = useState(data.totalSolved);
  const [streak, setStreak] = useState(data.streak);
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
    if (verdict === "AC") {
      setSolved(true);
      if (!data.solved) {
        setTotalSolved((current) => current + 1);
        setStreak((current) => Math.max(1, current + 1));
      }
    }
    if (verdict === "AC") {
      try {
        const response = await fetch(`/api/tasks/${data.id}/solutions`);
        if (response.ok) {
          const body = (await response.json()) as { items: Solution[] };
          setSolutions(body.items);
        }
      } catch {
        
      }
    }
  }, [data.id, data.solved]);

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
          const response = await fetch(`/api/submissions/${submissionId}`);
          if (response.status === 404) {
            fail("Отправка не найдена");
            return;
          }
          if (response.ok) apply((await response.json()) as SubmissionPayload);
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
      let response: Response;
      try {
        response = await fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ task_id: data.id, code }),
        });
      } catch {
        // GitHub Pages: бэкенда нет — локальная имитация проверки.
        const verdict = await mockJudge(code);
        if (verdict.verdict === "AC") offlineSaveTask(data.id);
        window.dispatchEvent(new Event("php-ex:auth-changed"));
        await finish(verdict.verdict);
        return;
      }
      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.includes("application/json")) throw new Error("API недоступен");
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

  // Фон мягко подстраивается под вердикт (изумруд при AC, янтарь по умолчанию).
  useEffect(() => {
    document.body.dataset.verdict = verdict ?? "";
    return () => { delete document.body.dataset.verdict; };
  }, [verdict]);

  const verdictUi = verdict ? VERDICT_UI[verdict] : undefined;
  // Реальное число пройденных тестов из payload, а не хардкод.
  const okCount = (result?.tests ?? []).filter((test) => test.status === "OK").length;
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
        ? `${okCount} из ${data.tests.length} тестов пройдено${
            data.isGuest || !result?.rating_delta ? "" : ` · +${result.rating_delta} рейтинга`
          }`
        : verdict
          ? result?.msg ?? "Проверка завершена"
          : "Отправьте решение: Ctrl+Enter или кнопка ниже.";

  return (
    <>
      <NxTaskLayout
        id={data.id}
        title={data.title}
        module={data.module}
        difficulty={data.difficulty}
        solvedPercent={data.solvedPercent}
        statementHtml={data.statementHtml}
        signature={data.signature}
        limits={data.limits}
        code={code}
        onCode={setCode}
        modules={data.modules}
        totalSolved={totalSolved}
        totalTasks={data.totalTasks}
        streak={streak}
        profileHref={data.profileHref}
        profileNick={data.profileNick}
        guest={data.isGuest}
        draftState={draftState}
        running={running}
        verdict={verdict}
        bannerTitle={bannerTitle}
        bannerText={bannerText}
        BannerIcon={BannerIcon}
        bannerTone={bannerTone}
        error={error}
        onReset={reset}
        onSubmit={submit}
        guestBlocked={data.guestBlocked}
        hints={hints}
        confirmLevel={confirmLevel}
        hintBusy={hintBusy}
        onOpenHint={openHint}
        onConfirmHint={() => void confirmHint()}
        onCancelHint={() => setConfirmLevel(null)}
        tests={rows}
        solutions={solutions}
        rating={rating}
        solved={solved}
        formatValue={formatValue}
      />
      <GuestLimitDialog
        open={guestDialog}
        guestUsed={data.guestUsed}
        guestLimit={data.guestLimit}
        onDismiss={() => setGuestDialog(false)}
      />
    </>
  );
}
