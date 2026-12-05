"use client";

/* Вкладка «Условие» (вынесено из nx-task-layout). */

/** Лёгкая подсветка сигнатуры PHP без внешних зависимостей. */
function escapeHtmlText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function highlightSignature(signature: string): string {
  const escaped = escapeHtmlText(signature);
  // single tokenizing pass so inserted markup is never re-scanned
  const master = /(\$[A-Za-z_]\w*)|\b(function|return|fn)\b|\b(array|int|float|string|bool|void|null|mixed|callable|iterable|self|static|never)\b|(=|:|,|\(|\)|\?)/g;
  return escaped.replace(master, (m, v: string | undefined, kw: string | undefined, type: string | undefined, punct: string | undefined) => {
    if (v) return `<span class="t-var">${v}</span>`;
    if (kw) return `<span class="t-keyword">${kw}</span>`;
    if (type) return `<span class="t-type">${type}</span>`;
    if (punct) return `<span class="t-punct">${punct}</span>`;
    return m;
  });
}

export function ConditionTab({
  id,
  title,
  totalTasks,
  difficulty,
  solvedPercent,
  limits,
  statementHtml,
  signature,
  inputExample,
  outputExample,
}: {
  id: number;
  title: string;
  totalTasks: number;
  difficulty: number;
  solvedPercent: number;
  limits: string;
  statementHtml: string;
  signature: string;
  inputExample: string | null;
  outputExample: string | null;
}) {
  return (
    <>
      <div className="nx-task-heading">
        <div className="nx-task-number">ЗАДАЧА {String(id).padStart(2, "0")} <span>ИЗ {totalTasks}</span></div>
        <h1>{title}</h1>
        <div className="nx-task-meta">
          <span className={`nx-difficulty nx-diff-${difficulty}`} role="img" aria-label={`Сложность ${difficulty} из 5`}>
            {Array.from({ length: 5 }, (_, i) => <i key={i} className={i < difficulty ? "on" : ""} />)}
          </span>
          <span>решено {solvedPercent}% · {limits}</span>
        </div>
        <div className="nx-markdown" dangerouslySetInnerHTML={{ __html: statementHtml }} />
      </div>

      <div className="nx-io-grid">
        <div className="nx-io-block">
          <div className="nx-io-label">Вход</div>
          <pre className="nx-io-pre">{inputExample ?? signature}</pre>
        </div>
        <div className="nx-io-block">
          <div className="nx-io-label">Выход</div>
          <pre className="nx-io-pre">{outputExample ?? "—"}</pre>
        </div>
      </div>

      <div className="nx-requirements">
        <div className="nx-requirement-title"><span className="nx-requirement-dot" /> Сигнатура</div>
        <pre className="nx-signature" dangerouslySetInnerHTML={{ __html: highlightSignature(signature) }} />
      </div>
    </>
  );
}
