"use client";

import { Check, ChevronLeft, ChevronRight, Play, RotateCcw, Terminal } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { NxShell } from "@/components/nx/nx-shell";
import { OFFLINE_MODULES, mockJudge, offlineProgress, offlineSaveTheory } from "@/lib/offline";
import { withBase } from "@/lib/base-path";

export interface TheoryScreenView {
  id: number;
  idx: number;
  title: string;
  bodyHtml: string;
  code: string;
}

interface Props {
  slug: string;
  title: string;
  screens: TheoryScreenView[];
  /** Успешно решённые шаги и последний рабочий код пользователя. */
  solvedCodes: Map<number, string>;
}

interface CheckResult {
  verdict: "AC" | "WA" | "RE";
  stdout: string;
  stderr: string;
  ms: number;
  expected?: string;
  saved: boolean;
}

export function NxLearn({ slug, title, screens, solvedCodes }: Props) {
  const [current, setCurrent] = useState(0);
  const [solved, setSolved] = useState<Set<number>>(() => new Set(solvedCodes.keys()));
  const [output, setOutput] = useState<CheckResult | null>(null);
  const [running, setRunning] = useState(false);
  const [codes, setCodes] = useState<Record<number, string>>(() =>
    Object.fromEntries(screens.map((screen) => [
      screen.id,
      solvedCodes.get(screen.id) ?? screen.code,
    ])),
  );

  const screen = screens[current];
  const code = screen ? (codes[screen.id] ?? screen.code) : "";

  // Статический деплой: подхватываем сохранённые AC-шаги и код из localStorage.
  useEffect(() => {
    const personal = offlineProgress();
    const codes: Record<number, string> = {};
    for (const screen of screens) {
      const saved = personal.theory[screen.id];
      if (saved) codes[screen.id] = saved;
    }
    if (Object.keys(codes).length > 0) {
      setCodes((prev) => ({ ...prev, ...codes }));
      setSolved((prev) => new Set([...prev, ...Object.keys(codes).map(Number)]));
    }
  }, [screens]);

  const setCode = useCallback((value: string) => {
    if (!screen) return;
    setCodes((prev) => ({ ...prev, [screen.id]: value }));
    setOutput(null);
  }, [screen]);

  const go = (index: number) => {
    if (index < 0 || index >= screens.length) return;
    setOutput(null);
    setCurrent(index);
  };

  /** Зачёт только после AC: сервер сравнивает stdout с эталоном и сохраняет код. */
  const run = async () => {
    if (!screen || running) return;
    setRunning(true);
    setOutput(null);
    try {
      let result: CheckResult;
      try {
        const response = await fetch(`/api/theory/${screen.id}/check`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const contentType = response.headers.get("content-type") ?? "";
        if (!contentType.includes("application/json")) throw new Error("not JSON");
        result = (await response.json()) as CheckResult;
      } catch {
        // GitHub Pages: /api/theory/* отсутствует → локальная имитация.
        result = await mockJudge(code);
        if (result.verdict === "AC") {
          offlineSaveTheory(screen.id, code);
          result = { ...result, saved: true };
        }
      }
      setOutput(result);
      if (result.verdict === "AC") {
        setSolved((prev) => new Set(prev).add(screen.id));
      }
    } catch {
      setOutput({ verdict: "RE", stdout: "", stderr: "Не удалось запустить песочницу", ms: 0, saved: false });
    } finally {
      setRunning(false);
    }
  };

  if (!screen) return null;

  const isSolved = solved.has(screen.id);
  const solvedCount = solved.size;

  return (
    <NxShell>
      <section className="nx-page nx-learn-page" aria-label="Модуль теории">
        <header className="nx-page-head nx-learn-head">
          <h1 className="nx-page-title">{screen.title}</h1>
          <p className="nx-page-lede nx-learn-subtitle">
            {slug} · Экран {current + 1} из {screens.length} · пройдено {solvedCount} из {screens.length} · зачёт — только после верного вывода.
          </p>
        </header>

        <nav className="nx-module-strip" role="tablist" aria-label="Модули теории">
          {OFFLINE_MODULES.map((item) => (
            <Link
              key={item.slug}
              href={withBase(`/learn/${item.slug}`)}
              role="tab"
              aria-selected={item.slug === slug}
              className={`nx-module-strip__tab${item.slug === slug ? " active" : ""}`}
              title={item.title}
            >{item.slug}</Link>
          ))}
        </nav>

        <div className="nx-paper nx-learn-paper">
          <div className="nx-screens" role="group" aria-label="Экраны модуля">
            {screens.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={index === current ? "nx-screen-dot active" : solved.has(item.id) ? "nx-screen-dot done" : "nx-screen-dot"}
                onClick={() => go(index)}
                title={item.title}
                aria-label={`Экран ${index + 1}: ${item.title}${solved.has(item.id) ? " (пройден)" : ""}`}
              >
                <span className="nx-screen-num">
                  {solved.has(item.id) && index !== current ? <Check size={12} /> : String(index + 1).padStart(2, "0")}
                </span>
                <span className="nx-screen-label">{item.title}</span>
              </button>
            ))}
          </div>

          <div key={screen.id} className="nx-theory-body nx-theory-body--animated" dangerouslySetInnerHTML={{ __html: screen.bodyHtml }} />

          <div className="nx-theory-editor">
            <div className="nx-theory-head">
              <span className="nx-theory-name">example_{slug}_{screen.idx}.php</span>
              <div className="nx-theory-tools">
                <span className="nx-mono">PHP 8.6</span>
                <span className="nx-theory-status">{isSolved ? "решено ✓" : "ожидает проверки"}</span>
              </div>
            </div>
            <div key={`code-${screen.id}`} className="nx-theory-code nx-theory-body--animated" aria-label="Код примера PHP" spellCheck={false} tabIndex={0}>
              <textarea
                className="nx-theory-input"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                aria-label="Редактор кода примера PHP"
                spellCheck={false}
              />
            </div>
            <div className="nx-theory-actions">
              <button type="button" className="nx-btn nx-btn-primary" onClick={run} disabled={running}>
                <Play size={13} fill="currentColor" /> {running ? "Проверка…" : "Запустить"}
              </button>
              <span className="nx-theory-meta"><Terminal size={11} /> Песочница · 2 с · 128 МБ · без рейтинга</span>
            </div>
            {output ? (
              <div className="nx-theory-output" aria-live="polite">
                <div className="nx-theory-output-head">
                  <span className={`nx-theory-out-label nx-theory-verdict-${output.verdict.toLowerCase()}`}>
                    {output.verdict === "AC" ? "вердикт AC — шаг засчитан" : `вердикт ${output.verdict}`} · {output.ms} мс
                    {output.saved ? " · сохранено" : ""}
                  </span>
                </div>
                <pre>{output.stdout || "—"}</pre>
                {output.stderr ? <pre className="nx-out-err">{output.stderr}</pre> : null}
                {output.verdict === "WA" && output.expected !== undefined ? (
                  <pre className="nx-out-expected">ожидалось: {output.expected}</pre>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="nx-theory-foot">
            <button type="button" className="nx-btn nx-btn-secondary" onClick={() => go(current - 1)} disabled={current === 0}>
              <ChevronLeft size={14} /> Назад
            </button>
            <Link href={withBase(`/tasks?module=${slug}`)} className="nx-btn nx-btn-secondary">
              <RotateCcw size={13} /> К задачам модуля
            </Link>
            <button type="button" className="nx-btn nx-learn-next" onClick={() => go(current + 1)} disabled={current === screens.length - 1}>
              Далее <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </NxShell>
  );
}
