"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight, BookOpen, Check, ChevronRight, Circle, Clock3, Code2,
  Flame, Lightbulb, Loader2, Menu, Play, RotateCcw,
  Settings2, ShieldCheck, Sparkles, Terminal, Trophy, X, AlertTriangle, Cpu,
} from "lucide-react";
import type { TaskModuleNav } from "@/components/task/task-workspace";
import { CodeEditor } from "@/components/editor/code-editor";
import { pluralDays } from "@/lib/plural";
import { offlineModule, offlineTheoryHtml } from "@/lib/offline";

export interface NxTaskLayoutProps {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  solvedPercent: number;
  statementHtml: string;
  signature: string;
  limits: string;
  code: string;
  onCode: (code: string) => void;
  modules: TaskModuleNav[];
  totalSolved: number;
  totalTasks: number;
  streak: number;
  profileHref: string;
  profileNick: string;
  guest: boolean;
  draftState: string;
  running: boolean;
  verdict: string | null;
  bannerTitle: string;
  bannerText: string;
  BannerIcon: typeof Play;
  bannerTone: string;
  error: string | null;
  onReset: () => void;
  onSubmit: () => void;
  guestBlocked: boolean;
  hints: Array<{ level: number; cost: number; purchased: boolean; text: string | null }>;
  confirmLevel: number | null;
  hintBusy: boolean;
  onOpenHint: (hint: { level: number; cost: number; purchased: boolean; text: string | null }) => void;
  onConfirmHint: () => void;
  onCancelHint: () => void;
  tests: Array<{ n: number; is_open: boolean; input?: unknown[]; expected?: unknown; got?: unknown; status: string; ms?: number }>;
  solutions: Array<{ title: string; code: string; note: string }>;
  rating: number;
  solved: boolean;
  formatValue: (value: unknown) => string;
}

const VERDICT_ICON = { AC: Check, WA: X, CE: AlertTriangle, RE: AlertTriangle, TLE: Clock3, ML: Cpu } as const;
const MODULE_COLORS = ["mint", "blue", "peach", "lilac", "sand", "blue", "mint", "peach"];

type LeftTab = "condition" | "hints" | "solutions" | "theory";

const LEFT_TABS: Array<{ id: LeftTab; label: string }> = [
  { id: "condition", label: "Условие" },
  { id: "hints", label: "Подсказки" },
  { id: "solutions", label: "Решения" },
];

/** Лёгкая подсветка сигнатуры PHP без внешних зависимостей. */
function escapeHtmlText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function highlightSignature(signature: string): string {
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

function pluralTasks(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "задача решена";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "задачи решены";
  return "задач решено";
}

export function NxTaskLayout(props: NxTaskLayoutProps) {
  const {
    id, title, module, difficulty, solvedPercent, statementHtml, signature, limits,
    code, onCode, modules, totalSolved, totalTasks, streak, profileHref,
    guest, draftState, running, verdict, bannerTitle, bannerText, BannerIcon, bannerTone,
    error, onReset, onSubmit, guestBlocked, hints, confirmLevel, hintBusy,
    onOpenHint, onConfirmHint, onCancelHint, tests, solutions, rating, solved, formatValue,
  } = props;
  const currentModule = modules.find((item) => item.slug === module);
  const [editorSettings, setEditorSettings] = useState(false);
  const [routeSettings, setRouteSettings] = useState(false);
  const [fontSize, setFontSize] = useState(13);
  const [wordWrap, setWordWrap] = useState(false);
  const [compactRoute, setCompactRoute] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [leftTab, setLeftTab] = useState<LeftTab>("condition");

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const moduleIdx = Math.max(0, modules.findIndex((item) => item.slug === module));
  const currentTasks = Array.from({ length: currentModule?.total ?? 6 }, (_, index) => ({
    num: String(index + 1).padStart(2, "0"),
    status: index < (currentModule?.solved ?? 0) ? "done" : index === (currentModule?.solved ?? 0) ? "active" : "locked",
  }));

  // Чёткие блоки «Вход»/«Выход» (моноширинные) из первого открытого теста.
  const openTest = tests.find((test) => test.is_open);
  const inputExample = openTest ? formatValue(openTest.input) : null;
  const outputExample = openTest ? formatValue(openTest.expected) : null;

  const verdictTone = error ? "danger" : verdict === "AC" ? "success" : verdict ? bannerTone : "idle";

  return (
    <div className={`nx-root nx-mesh-shell nx-task${sidebarOpen ? " sidebar-is-open" : ""}`}>
      <div className="nx-workspace">
        <aside className="nx-sidebar" id="nx-task-sidebar">
          <div className="nx-side-head">
            <button
              type="button"
              className="nx-sidebar-toggle"
              aria-label="Показать маршрут"
              aria-expanded={sidebarOpen}
              aria-controls="nx-task-sidebar"
              onClick={() => setSidebarOpen((value) => !value)}
            ><Menu size={15} /></button>
            <span>ТВОЙ МАРШРУТ</span>
            <button
              type="button"
              aria-label="Настройки маршрута"
              aria-expanded={routeSettings}
              onClick={() => setRouteSettings((value) => !value)}
            ><Settings2 size={15} /></button>
          </div>
          {routeSettings ? (
            <div className="nx-settings-pop" role="group" aria-label="Настройки маршрута">
              <label className="nx-settings-row">
                <input type="checkbox" checked={compactRoute} onChange={(event) => setCompactRoute(event.target.checked)} />
                <span>Компактный список модулей</span>
              </label>
              <button className="nx-btn" type="button" onClick={() => setRouteSettings(false)}>Готово</button>
            </div>
          ) : null}
          <div className="nx-card nx-progress-card">
            <div className="nx-progress-top">
              <div><span className="nx-eyebrow">PHP 8.6</span><h2>Путь разработчика</h2></div>
              <span className="nx-progress-fraction">{totalSolved}<span>/{totalTasks}</span></span>
            </div>
            <div className="nx-progress-track"><span style={{ width: `${totalTasks ? (100 * totalSolved) / totalTasks : 0}%` }} /></div>
            <div className="nx-progress-foot"><span><Check size={12} /> {totalSolved} {pluralTasks(totalSolved)}</span><span>Пройдено · {totalTasks ? Math.round((100 * totalSolved) / totalTasks) : 0}%</span></div>
          </div>
          <nav className={`nx-module-list ${compactRoute ? "compact" : ""}`} aria-label="Модули курса">
            {modules.map((item, index) => (
              <Link key={item.slug} href={`/tasks?module=${item.slug}`} className={`nx-module-row nx-module-link ${module === item.slug ? "selected" : ""}`} onClick={() => setSidebarOpen(false)}>
                <span className={`nx-module-icon ${MODULE_COLORS[index % MODULE_COLORS.length]}`}>{String(item.idx + 1).padStart(2, "0")}</span>
                <span className="nx-module-copy">
                  <span className="nx-module-title">{item.title}</span>
                  <span className="nx-module-meta">{item.solved} из {item.total} задач</span>
                </span>
                <span className={`nx-module-state ${item.solved === item.total ? "complete" : ""}`}>
                  {item.solved === item.total ? <Check size={13} /> : <span>{item.solved}/{item.total}</span>}
                </span>
              </Link>
            ))}
          </nav>
          <div className="nx-side-bottom">
            <div className="nx-daily-note"><div className="nx-note-icon"><Sparkles size={15} /></div><div><strong>Немного каждый день</strong><p>15 минут — и ты уже ближе к цели.</p></div></div>
            <div className="nx-legal"><ShieldCheck size={13} /> {guest ? "Войди, чтобы сохранить прогресс" : `Рейтинг ${rating > 0 ? `+${rating}` : rating}`}</div>
          </div>
        </aside>

        <div className="nx-lesson">
          <div className="nx-breadcrumb">
            <span>Курс PHP 8.6</span><ChevronRight size={13} />
            <span>{currentModule?.title ?? module}</span><ChevronRight size={13} />
            <span className="nx-crumb-current">Задача {String(id).padStart(2, "0")}</span>
            <span className="nx-breadcrumb-spacer" />
            <span className="nx-key-hint"><kbd>Ctrl</kbd><kbd>Enter</kbd> проверить</span>
          </div>

          <div className="nx-lesson-grid">
            {/* ЛЕВАЯ ПАНЕЛЬ: независимый скролл + компактные табы. */}
            <section className="nx-card nx-lesson-card" aria-label="Условие задачи">
              <div className="nx-panel-tabs nx-lesson-tabs" role="tablist" aria-label="Материалы задачи">
                {[...LEFT_TABS, { id: "theory" as const, label: `Теория (${module})` }].map((tab) => {
                  const selected = leftTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      className={`nx-panel-tab${selected ? " active" : ""}`}
                      onClick={() => setLeftTab(tab.id)}
                    >
                      {tab.label}
                      {tab.id === "hints" && hints.length > 0 ? <span className="nx-tab-count">{hints.length}</span> : null}
                      {tab.id === "solutions" && solutions.length > 0 ? <span className="nx-tab-count">{solutions.length}</span> : null}
                    </button>
                  );
                })}
              </div>

              <div className="nx-panel-scroll" role="tabpanel">
                {leftTab === "condition" ? (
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
                ) : leftTab === "theory" ? (
                  <div className="nx-theory-inline nx-panel-section">
                    {(() => {
                      const screens = offlineModule(module)?.theory ?? [];
                      const first = screens[0];
                      const html = first ? offlineTheoryHtml(module, first.id) : null;
                      return html ? (
                        <>
                          <div className="nx-theory-inline-head">
                            <BookOpen size={14} /> <strong>{first?.title}</strong>
                            <Link href={`/learn/${module}`} className="nx-next">Вся теория {module} <ArrowRight size={13} /></Link>
                          </div>
                          <div className="nx-theory-body" dangerouslySetInnerHTML={{ __html: html }} />
                        </>
                      ) : <p className="nx-hint-note">Теория модуля {module} недоступна.</p>;
                    })()}
                  </div>
                ) : leftTab === "hints" ? (
                  <div className="nx-hint-wrap nx-panel-section">
                    {guest ? (
                      <p className="nx-hint-note">Подсказки доступны после входа в аккаунт.</p>
                    ) : (
                      <>
                        {hints.length === 0 ? <p className="nx-hint-note">Для этой задачи подсказок пока нет.</p> : null}
                        {hints.map((hint) => (
                          <div key={hint.level} className="nx-hint-item">
                            <button className="nx-hint-trigger" type="button" onClick={() => onOpenHint(hint)} aria-expanded={hint.purchased || confirmLevel === hint.level}>
                              <Lightbulb size={15} /> <span>Подсказка {hint.level}</span> <ChevronRight size={14} />
                            </button>
                            {hint.text ? <p className="nx-hint-content">{hint.text}</p> : null}
                          </div>
                        ))}
                        {confirmLevel !== null ? (
                          <div className="nx-hint-confirm" role="group" aria-label="Подтверждение списания">
                            <span>Списать {hints.find((item) => item.level === confirmLevel)?.cost} очков?</span>
                            <button className="nx-btn nx-btn-primary" type="button" onClick={onConfirmHint} disabled={hintBusy}>Да, показать</button>
                            <button className="nx-btn" type="button" onClick={onCancelHint} disabled={hintBusy}>Отмена</button>
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="nx-solutions nx-panel-section">
                    {solutions.length === 0 ? (
                      <p className="nx-hint-note">Решения откроются после верной проверки (AC).</p>
                    ) : solutions.map((solution) => (
                      <article key={solution.title} className="nx-solution">
                        <h4>{solution.title}</h4><p>{solution.note}</p><pre>{solution.code}</pre>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div className="nx-lesson-footer">
                <span><Clock3 size={14} /> ~ 5 минут</span><span className="nx-footer-dot" /><span>PHP 8.6</span>
                <Link href="/tasks" className="nx-next">Все задачи <ArrowRight size={14} /></Link>
              </div>
            </section>

            {/* ПРАВАЯ ПАНЕЛЬ: редактор 70% + вердикт/тесты 30%. */}
            <section className="nx-editor" aria-label="Редактор кода и проверка">
              <div className="nx-editor-pane">
                <div className="nx-editor-top">
                  <div className="nx-editor-file"><span className="nx-art-file">php</span><span>task_{id}.php</span><span className="nx-unsaved-dot" /></div>
                  <div className="nx-editor-tools">
                    <span>{draftState}</span>
                    <button
                      type="button"
                      aria-label="Настройки редактора"
                      aria-expanded={editorSettings}
                      onClick={() => setEditorSettings((value) => !value)}
                    ><Settings2 size={14} /></button>
                  </div>
                </div>
                {editorSettings ? (
                  <div className="nx-settings-pop nx-settings-editor" role="group" aria-label="Настройки редактора">
                    <label className="nx-settings-row">
                      <span>Размер шрифта</span>
                      <input type="range" min={11} max={20} value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} />
                      <span className="nx-num">{fontSize}px</span>
                    </label>
                    <label className="nx-settings-row">
                      <input type="checkbox" checked={wordWrap} onChange={(event) => setWordWrap(event.target.checked)} />
                      <span>Перенос строк</span>
                    </label>
                    <button className="nx-btn" type="button" onClick={() => setEditorSettings(false)}>Готово</button>
                  </div>
                ) : null}
                <div className="nx-editor-body"><CodeEditor value={code} onChange={onCode} onSubmit={onSubmit} fontSize={fontSize} wordWrap={wordWrap} /></div>
                <div className="nx-editor-toolbar">
                  <span className="nx-editor-statusline">PHP 8.6 · UTF-8</span>
                  <div className="nx-editor-actions">
                    <button className="nx-reset-button" type="button" onClick={onReset}><RotateCcw size={14} /> Сброс</button>
                    <button className="nx-run-button" type="button" onClick={onSubmit} disabled={running}>
                      {running ? <Loader2 size={15} className="nx-spin" /> : <Play size={15} fill="currentColor" />}
                      {guestBlocked ? "Нужен аккаунт" : running ? "Проверка…" : "Проверить"} <span className="nx-kbd">Ctrl+Enter</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="nx-verdict-panel" aria-live="polite">
                {(verdict || error || running) ? (
                  <div className={`nx-verdict nx-tone-${bannerTone}${verdict === "AC" ? " is-celebrating" : ""}`} role="status">
                    <BannerIcon aria-hidden="true" className={running ? "nx-spin" : ""} />
                    <div>
                      <strong>{bannerTitle}{verdict ? ` · ${verdict}` : ""}</strong>
                      <span>{bannerText}</span>
                      {verdict === "AC" && rating > 0 ? (
                        <span className="nx-rating-gain" aria-label={`Начислено ${rating} очков рейтинга`}>+{rating} рейтинга</span>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className={`nx-verdict nx-tone-idle`} role="status">
                    <Play aria-hidden="true" />
                    <div><strong>Готово к проверке</strong><span>Отправьте решение: Ctrl+Enter или кнопка.</span></div>
                  </div>
                )}

                <div className="nx-tests-mini nx-tests-card" aria-label="Результаты тестов">
                  <div className="nx-panel-head"><h3>Тесты</h3><span className="nx-num">{tests.length}</span></div>
                  <div className="nx-table-scroll" role="region" aria-label="Результаты тестов" tabIndex={0}>
                    <table className="nx-tests-table">
                      <thead><tr><th>№</th><th>Вход</th><th>Ожидание</th><th>Получено</th><th>Статус</th><th>мс</th></tr></thead>
                      <tbody>
                        {tests.map((test) => {
                          const hidden = !test.is_open;
                          const status = test.status === "OK" ? "OK" : test.status === "FAIL" ? "FAIL" : test.status === "skipped" ? "пропущен" : test.status === "running" ? "выполняется" : "ожидает";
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

              </div>
            </section>
          </div>

          <div className="nx-bottom-bar">
            <div className="nx-bottom-challenges">
              <span className="nx-bottom-label">ЗАДАЧИ МОДУЛЯ</span>
              {currentTasks.map((task) => (
                <span key={task.num} className={`nx-challenge-dot ${task.status}`} title={`Задача ${task.num}`}>
                  {task.status === "done" ? <Check size={12} /> : task.num}
                </span>
              ))}
              <Link href="/tasks" className="nx-all-tasks">Все задачи →</Link>
            </div>
            <div className="nx-online-note"><Circle size={7} fill="currentColor" /> {guest ? "Гостевой режим · прогресс не сохраняется" : `Стрик ${streak} ${pluralDays(streak)}`}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
