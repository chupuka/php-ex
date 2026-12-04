"use client";

import { Check, ChevronLeft, ChevronRight, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PaperSketch } from "./paper-sketch";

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
  viewedIds: number[];
  fallbackSvg: string;
}

export function TheoryWorkspace({ slug, title, screens, viewedIds, fallbackSvg }: Props) {
  const [current, setCurrent] = useState(0);
  const [viewed, setViewed] = useState<Set<number>>(new Set(viewedIds));
  const [code, setCode] = useState(screens[0]?.code ?? "");
  const [output, setOutput] = useState<{ stdout: string; stderr: string; ms: number; error?: string } | null>(null);
  const [running, setRunning] = useState(false);

  const screen = screens[current];

  const markViewed = async (id: number) => {
    if (viewed.has(id)) return;
    setViewed((previous) => new Set(previous).add(id));
    try {
      await fetch(`/api/theory/${id}/viewed`, { method: "POST" });
    } catch {
      // повторная отметка при следующем открытии
    }
  };

  useEffect(() => {
    if (!screen) return;
    setCode(screen.code);
    setOutput(null);
    const timer = window.setTimeout(() => void markViewed(screen.id), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen?.id]);

  const go = (index: number) => {
    if (index < 0 || index >= screens.length) return;
    if (screen) void markViewed(screen.id);
    setCurrent(index);
  };

  const run = async () => {
    setRunning(true);
    setOutput(null);
    try {
      const response = await fetch("/api/sandbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      setOutput((await response.json()) as typeof output);
    } catch {
      setOutput({ stdout: "", stderr: "Не удалось запустить песочницу", ms: 0, error: "RE" });
    } finally {
      setRunning(false);
    }
  };

  if (!screen) return <div className="container" style={{ paddingBlockStart: 100 }}>У модуля нет экранов теории.</div>;

  return (
    <div className="container page-grid" style={{ paddingBlockStart: "calc(var(--nav-h) + 24px)", paddingBlockEnd: 48 }}>
      <div>
        <div className="sheet">
          <div className="sheet-body">
            <h2>{screen.title}</h2>
            <div className="sheet-meta">Экран {current + 1} · {screens.length} · Теория · {title} ({slug})</div>

            <div className="theory-stepper" role="tablist" aria-label="Экраны модуля">
              {screens.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={index === current}
                  className={index === current ? "step-dot active" : viewed.has(item.id) ? "step-dot done" : "step-dot"}
                  onClick={() => go(index)}
                  title={item.title}
                >
                  {viewed.has(item.id) ? <Check aria-hidden="true" /> : <span className="mono">{item.idx}</span>}
                </button>
              ))}
            </div>

            <div className="markdown" dangerouslySetInnerHTML={{ __html: screen.bodyHtml }} />

            <div className="panel-title" style={{ marginBlockStart: 20 }}>Пример · PHP 8.6</div>
            <div className="editor-shell" style={{ marginBlockStart: 8 }}>
              <div className="editor-head"><span className="mono">example_{slug}_{screen.idx}.php</span></div>
              <div className="editor-body" style={{ blockSize: 220 }}>
                <textarea
                  className="theory-code"
                  value={code}
                  spellCheck={false}
                  aria-label="Код примера PHP"
                  onChange={(event) => setCode(event.target.value)}
                />
              </div>
              <div className="editor-foot">
                <button type="button" className="btn btn-primary" onClick={run} disabled={running}>
                  <Play aria-hidden="true" />{running ? "Запуск…" : "Запустить"}
                </button>
                <span className="meta">без тестов · без рейтинга · 2 с / 128 МБ</span>
              </div>
            </div>

            {output ? (
              <div className="sandbox-output mono" aria-live="polite">
                <div className="meta">{output.error ? `вердикт ${output.error}` : "вывод"} · {output.ms} мс</div>
                <pre>{output.stdout || "—"}</pre>
                {output.stderr ? <pre className="stderr">{output.stderr}</pre> : null}
              </div>
            ) : null}

            <div className="theory-nav">
              <button type="button" className="btn btn-outline" onClick={() => go(current - 1)} disabled={current === 0}>
                <ChevronLeft aria-hidden="true" />Назад
              </button>
              <button type="button" className="btn btn-outline" onClick={() => go(current + 1)} disabled={current === screens.length - 1}>
                Далее<ChevronRight aria-hidden="true" />
              </button>
              <Link className="btn btn-primary" href={`/tasks?module=${slug}`}>К задачам модуля</Link>
            </div>
          </div>
        </div>
      </div>

      <aside aria-label="Схема модуля">
        <PaperSketch slug={slug} fallbackSvg={fallbackSvg} />
      </aside>
    </div>
  );
}
