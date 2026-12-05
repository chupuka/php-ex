"use client";

import { useId, useState } from "react";

/** Сниппеты современного PHP 8.6 для живого превью в hero. */
interface Snippet {
  id: string;
  file: string;
  html: string;
  /** Подпись под карточкой, привязанная к активной вкладке. */
  foot: string;
}

const SNIPPETS: Snippet[] = [
  {
    id: "sumEven",
    file: "sumEven.php",
    html: [
      `<span class="t-tag">&lt;?php</span>`,
      ``,
      `<span class="t-keyword">function</span> <span class="t-fn">sumEven</span>(<span class="t-keyword">array</span> <span class="t-var">$nums</span>): <span class="t-keyword">int</span> {`,
      `  <span class="t-var">$sum</span> = <span class="t-number">0</span>;`,
      `  <span class="t-keyword">foreach</span> (<span class="t-var">$nums</span> <span class="t-keyword">as</span> <span class="t-var">$n</span>) {`,
      `    <span class="t-keyword">if</span> (<span class="t-var">$n</span> % <span class="t-number">2</span> === <span class="t-number">0</span>) {`,
      `      <span class="t-var">$sum</span> += <span class="t-var">$n</span>;`,
      `    }`,
      `  }`,
      `  <span class="t-keyword">return</span> <span class="t-var">$sum</span>;`,
      `}`,
    ].join("\n"),
    foot: "PHP 8.6 · типизированная функция sumEven(array $nums): int",
  },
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
    foot: "PHP 8.6 · оператор конвейера |> (pipe) для цепочки трансформаций",
  },
  {
    id: "readonly",
    file: "readonly.php",
    html: [
      `<span class="t-tag">&lt;?php</span>`,
      ``,
      `<span class="t-keyword">readonly class</span> <span class="t-fn">Config</span> {`,
      `  <span class="t-keyword">public function</span> <span class="t-fn">__construct</span>(`,
      `    <span class="t-keyword">public string</span> <span class="t-var">$env</span>,`,
      `    <span class="t-keyword">public bool</span> <span class="t-var">$debug</span> = <span class="t-keyword">false</span>,`,
      `  ) {}`,
      `}`,
      ``,
      `<span class="t-var">$prod</span> = <span class="t-keyword">clone</span> <span class="t-var">$config</span> <span class="t-keyword">with</span> { <span class="t-var">debug</span>: <span class="t-keyword">false</span> };`,
    ].join("\n"),
    foot: "PHP 8.6 · readonly class + clone with (модификация при клонировании)",
  },
];

/**
 * Переключаемое превью кода. Клавиатура: стрелки ←/→, Home/End, Enter/Space.
 * ARIA tabs: выбранная вкладка стилизуется через [aria-selected], панель role=tabpanel.
 */
export function HeroCodePreview() {
  const [active, setActive] = useState(0);
  const baseId = useId();
  const snippet = SNIPPETS[active];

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
    const list = event.currentTarget;
    const buttons = list.querySelectorAll<HTMLButtonElement>("[role='tab']");
    buttons[next]?.focus();
  };

  return (
    <div className="home-tui__sample hero-preview" aria-label="Примеры кода PHP 8.6">
      <div className="home-tui__sample-head hero-preview__head">
        <div
          className="hero-preview__tabs"
          role="tablist"
          aria-label="Примеры современного PHP 8.6"
          onKeyDown={onKeyDown}
        >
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
                onClick={() => setActive(index)}
              >
                {item.file}
              </button>
            );
          })}
        </div>
        <span className="hero-preview__lang">PHP 8.6</span>
      </div>
      <pre
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${snippet.id}`}
        tabIndex={0}
      >
        <code dangerouslySetInnerHTML={{ __html: snippet.html }} />
      </pre>
      <div className="home-tui__sample-foot">
        <span className="hero-preview__foot">{snippet.foot}</span>
      </div>
    </div>
  );
}
