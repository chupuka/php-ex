"use client";

import { useId, useState } from "react";
import { SpotlightCard } from "@/components/magic/spotlight-card";

/** Сниппеты современного PHP 8.6 для живого превью в hero. */
interface Snippet {
  id: string;
  file: string;
  html: string;
  /** Локальный/предзаписанный вывод. */
  output: string;
  /** Подпись под карточкой, привязанная к активной вкладке. */
  foot: string;
  /** Промежуточные значения конвейера: номер строки (1-based) → бейдж. */
  pipeSteps?: Record<number, string>;
}

const SNIPPETS: Snippet[] = [
  {
    id: "pipe",
    file: "pipe.php",
    html: [
      `<span class="t-tag">&lt;?php</span>`,
      ``,
      `<span class="t-var">$report</span> = <span class="t-var">$orders</span>`,
      `    <span class="t-op">|&gt;</span> <span class="t-fn">array_filter</span>(..., <span class="t-fn">fn</span>(<span class="t-var">$o</span>) =&gt; <span class="t-var">$o</span>-&gt;paid)`,
      `    <span class="t-op">|&gt;</span> <span class="t-fn">array_map</span>(<span class="t-fn">fn</span>(<span class="t-var">$o</span>) =&gt; <span class="t-var">$o</span>-&gt;total, ...)`,
      `    <span class="t-op">|&gt;</span> <span class="t-fn">array_sum</span>(...);`,
      ``,
      `<span class="t-keyword">echo</span> <span class="t-var">$report</span>;`,
    ].join("\n"),
    output: "1840.5",
    foot: "PHP 8.6 · оператор конвейера |> (pipe) для цепочки трансформаций",
    pipeSteps: { 4: "5 заказов", 5: "3 оплачено", 6: "[1200, 400, 240.5]", 8: "$ 1840.5" },
  },
  {
    id: "hooks",
    file: "hooks.php",
    html: [
      `<span class="t-tag">&lt;?php</span>`,
      ``,
      `<span class="t-keyword">class</span> <span class="t-fn">User</span> {`,
      `  <span class="t-keyword">public string</span> <span class="t-var">$email</span> {`,
      `    <span class="t-keyword">get</span> =&gt; <span class="t-var">$this</span>-&gt;email;`,
      `    <span class="t-keyword">set</span>(<span class="t-keyword">string</span> <span class="t-var">$v</span>) { <span class="t-var">$this</span>-&gt;email = <span class="t-fn">mb_strtolower</span>(<span class="t-var">$v</span>); }`,
      `  }`,
      `}`,
    ].join("\n"),
    output: "user@example.com",
    foot: "PHP 8.6 · property hooks: get/set для типизированных свойств",
  },
  {
    id: "clamp",
    file: "clamp.php",
    html: [
      `<span class="t-tag">&lt;?php</span>`,
      ``,
      `<span class="t-var">$volume</span> = <span class="t-number">137</span>;`,
      `<span class="t-keyword">echo</span> <span class="t-fn">clamp</span>(<span class="t-var">$volume</span>, <span class="t-number">0</span>, <span class="t-number">100</span>); <span class="t-comment">// 100</span>`,
    ].join("\n"),
    output: "100",
    foot: "PHP 8.6 · clamp($v, $min, $max) — ограничение диапазона",
  },
];

/**
 * Переключаемое превью кода + «запуск» (300 мс анимация, локальный/предзаписанный вывод).
 * Клавиатура: стрелки ←/→, Home/End. ARIA tabs.
 */
export function HeroCodePreview() {
  const [active, setActive] = useState(0);
  const [running, setRunning] = useState(false);
  const [ran, setRan] = useState(true);
  const [flash, setFlash] = useState(0);
  const [pipeStep, setPipeStep] = useState(0);
  const baseId = useId();
  const snippet = SNIPPETS[active];
  const lines = snippet.html.split("\n");
  const pipeLines = Object.keys(snippet.pipeSteps ?? {}).map(Number).sort((a, b) => a - b);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const last = SNIPPETS.length - 1;
    let next = active;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = active === last ? 0 : active + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = active === 0 ? last : active - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else return;
    event.preventDefault();
    setActive(next);
    setFlash((n) => n + 1);
    const list = event.currentTarget;
    const buttons = list.querySelectorAll<HTMLButtonElement>("[role='tab']");
    buttons[next]?.focus();
  };

  const run = () => {
    setRunning(true);
    setRan(false);
    setFlash((n) => n + 1);
    setPipeStep(0);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const steps = pipeLines;
    if (reduceMotion || steps.length === 0) {
      // Без анимации: сразу показываем итог.
      setPipeStep(steps.length);
      window.setTimeout(() => { setRunning(false); setRan(true); }, 250);
      return;
    }
    // Рентген конвейера: пошаговая подсветка строк |>, 180 мс на шаг.
    steps.forEach((line, index) => {
      window.setTimeout(() => setPipeStep(index + 1), (index + 1) * 180);
    });
    window.setTimeout(() => {
      setPipeStep(0);
      setRunning(false);
      setRan(true);
    }, (steps.length + 1) * 180);
  };

  return (
    <SpotlightCard className="home-tui__sample hero-preview" aria-label="Примеры кода PHP 8.6">
      <div className="home-tui__sample-head hero-preview__head">
        <div className="hero-preview__tabs" role="tablist" aria-label="Примеры современного PHP 8.6" onKeyDown={onKeyDown}>
          {SNIPPETS.map((item, index) => {
            const selected = index === active;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`${baseId}-tab-${item.id}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel`}
                tabIndex={selected ? 0 : -1}
                className={`hero-preview__tab${selected ? " is-active" : ""}`}
                onClick={() => { setActive(index); setRan(true); setFlash((n) => n + 1); setPipeStep(0); }}
              >
                {item.file}
              </button>
            );
          })}
        </div>
        <button type="button" className="hero-preview__run nx-btn-primary" onClick={run} disabled={running} aria-label="Запустить пример">
          {running ? "…" : "▶"} {running ? "Запуск" : "Запустить"}
        </button>
      </div>
      <pre role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${snippet.id}`} tabIndex={0}>
        <code>
          {lines.map((line, index) => {
            const stepValue = snippet.pipeSteps?.[index + 1];
            const activeLine = stepValue !== undefined && pipeStep > 0 && index + 1 === pipeLines[pipeStep - 1];
            return (
              <span key={index} className={`hero-preview__line${activeLine ? " is-pipe-active" : ""}`}>
                <span dangerouslySetInnerHTML={{ __html: line || " " }} />
                {activeLine ? <span className="hero-preview__pipe-badge">{stepValue}</span> : null}
                {"\n"}
              </span>
            );
          })}
        </code>
      </pre>
      <div key={flash} className={`hero-preview__output${ran ? " is-shown" : ""}${running ? " is-running" : ""}${flash > 0 ? " is-flash" : ""}`} aria-live="polite">
        <span className="hero-preview__output-label">$</span> {snippet.output}
      </div>
      <div className="home-tui__sample-foot">
        <span className="hero-preview__foot">{snippet.foot}</span>
      </div>
    </SpotlightCard>
  );
}
