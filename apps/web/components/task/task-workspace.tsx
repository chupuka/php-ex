"use client";

import { Check, Clock, Cpu, Loader2, Play, AlertTriangle, X } from "lucide-react";
import { useState } from "react";
import { NxTaskLayout } from "@/components/nx/nx-task-layout";
import { GuestLimitDialog } from "@/components/auth/guest-limit-dialog";
import { useKeyboardInset } from "@/lib/use-keyboard-inset";
import type { PublicTest } from "@/lib/serialize-task";
import { safeResponse } from "@/lib/api";
import { useTaskRunner, type Solution, type HintState } from "@/hooks/use-task-runner";
import type { TaskRunner } from "@/hooks/use-task-runner";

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

const VERDICT_UI: Record<string, { title: string; icon: typeof Check; tone: string }> = {
  AC: { title: "Решение принято", icon: Check, tone: "success" },
  WA: { title: "Неверный ответ", icon: X, tone: "danger" },
  CE: { title: "Ошибка синтаксиса", icon: AlertTriangle, tone: "warning" },
  RE: { title: "Ошибка выполнения", icon: AlertTriangle, tone: "runtime" },
  TLE: { title: "Превышен лимит времени", icon: Clock, tone: "runtime" },
  ML: { title: "Превышен лимит памяти", icon: Cpu, tone: "runtime" },
};

const formatValue = (value: unknown) => (value === undefined ? "—" : JSON.stringify(value));

/** Управление подсказками (отдельно от потока отправки). */
function useHints(data: TaskData, rating: number, setRating: TaskRunner["setRating"]) {
  const [hints, setHints] = useState<HintState[]>(data.hints);
  const [confirmLevel, setConfirmLevel] = useState<number | null>(null);
  const [hintBusy, setHintBusy] = useState(false);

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
      const { data: body, ok } = await safeResponse<{ text?: string; delta?: number; rating?: number }>(
        `/api/tasks/${data.id}/hints/${level}`, {},
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: true }) },
      );
      if (!ok || body.text === undefined) throw new Error("Не удалось открыть подсказку");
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

  return { hints, confirmLevel, hintBusy, openHint, confirmHint, cancelHint: () => setConfirmLevel(null) };
}

export function TaskWorkspace({ data }: { data: TaskData }) {
  useKeyboardInset();
  const [guestDialog, setGuestDialog] = useState(data.guestBlocked);

  const runner = useTaskRunner({
    id: data.id,
    authenticated: data.authenticated,
    initialCode: data.initialCode,
    template: data.template,
    solved: data.solved,
    totalSolved: data.totalSolved,
    streak: data.streak,
    rating: data.rating,
    initialSolutions: data.solutions,
    onGuestBlocked: () => setGuestDialog(true),
  });

  const hintState = useHints(data, runner.rating, runner.setRating);

  const rows = data.tests.map((test) => {
    const live = runner.result?.tests.find((item) => item.n === test.n);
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

  const verdict = runner.verdict;
  const verdictUi = verdict ? VERDICT_UI[verdict] : undefined;
  const BannerIcon = runner.running ? Loader2 : verdictUi?.icon ?? Play;
  const bannerTone = runner.running ? "running" : verdictUi?.tone ?? "idle";
  const bannerTitle = runner.running
    ? "Проверка выполняется"
    : verdictUi?.title ?? (runner.error ? "Ошибка отправки" : "Готово к проверке");
  const bannerText = runner.error
    ? runner.error
    : runner.running
      ? `Задача ${data.id} · ${data.limits}`
      : verdict === "AC"
        ? `${runner.okCount} из ${data.tests.length} тестов пройдено${
            data.isGuest || !runner.result?.rating_delta ? "" : ` · +${runner.result.rating_delta} рейтинга`
          }`
        : verdict
          ? runner.result?.msg ?? "Проверка завершена"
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
        code={runner.code}
        onCode={runner.setCode}
        modules={data.modules}
        totalSolved={runner.totalSolved}
        totalTasks={data.totalTasks}
        streak={runner.streak}
        profileHref={data.profileHref}
        profileNick={data.profileNick}
        guest={data.isGuest}
        draftState={runner.draftState}
        running={runner.running}
        verdict={verdict}
        bannerTitle={bannerTitle}
        bannerText={bannerText}
        BannerIcon={BannerIcon}
        bannerTone={bannerTone}
        error={runner.error}
        onReset={runner.reset}
        onSubmit={runner.submit}
        guestBlocked={data.guestBlocked}
        hints={hintState.hints}
        confirmLevel={hintState.confirmLevel}
        hintBusy={hintState.hintBusy}
        onOpenHint={hintState.openHint}
        onConfirmHint={() => void hintState.confirmHint()}
        onCancelHint={hintState.cancelHint}
        tests={rows}
        solutions={runner.solutions}
        rating={runner.rating}
        solved={runner.solved}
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
