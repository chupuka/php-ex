"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight, BookOpen, Check, ChevronRight, Circle, Clock3, Code2,
  Flame, Lightbulb, ListFilter, Loader2, LockKeyhole, Menu, Play, RotateCcw,
  Settings2, ShieldCheck, Sparkles, Terminal, Trophy, X, AlertTriangle, Cpu,
} from "lucide-react";
import type { TaskModuleNav } from "@/components/task/task-workspace";
import { CodeEditor } from "@/components/editor/code-editor";
import { pluralDays } from "@/lib/plural";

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
    code, onCode, modules, totalSolved, totalTasks, streak, profileHref, profileNick,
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

  return (
    <div className={`nx-root nx-task${sidebarOpen ? " sidebar-is-open" : ""}`}>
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
            <div className="nx-progress-foot"><span><Check size={12} /> {totalSolved} {pluralTasks(totalSolved)}</span><span>{totalTasks ? Math.round((100 * totalSolved) / totalTasks) : 0}%</span></div>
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
            <span className="nx-key-hint"><kbd>⌘</kbd><kbd>↵</kbd> отправить</span>
          </div>

          <div className="nx-lesson-grid">
            <section className="nx-card nx-lesson-card">
              <div className="nx-lesson-tabs">
                <span className="active"><BookOpen size={15} /> Задача</span>
                <Link href={`/learn/${module}`}><Code2 size={15} /> Теория</Link>
                <span className="nx-difficulty"><i /> {difficulty <= 2 ? "НАЧАЛЬНЫЙ" : difficulty <= 3 ? "СРЕДНИЙ" : "СЛОЖНЫЙ"}</span>
              </div>

              <div className="nx-task-heading">
                <div className="nx-task-number">ЗАДАЧА {String(id).padStart(2, "0")} <span>ИЗ {totalTasks}</span></div>
                <h1>{title}</h1>
                <div className="nx-task-meta">решено {solvedPercent}% · {limits}</div>
                <div className="nx-markdown" dangerouslySetInnerHTML={{ __html: statementHtml }} />
              </div>

              {(verdict || error || running) && (
                <div className={`nx-verdict nx-tone-${bannerTone}`} aria-live="polite" role="status">
                  <BannerIcon aria-hidden="true" className={running ? "nx-spin" : ""} />
                  <div><strong>{bannerTitle}{verdict ? ` · ${verdict}` : ""}</strong><span>{bannerText}</span></div>
                </div>
              )}

              <div className="nx-requirements">
                <div className="nx-requirement-title"><span className="nx-requirement-dot" /> Сигнатура</div>
                <pre className="nx-signature">{signature}</pre>
              </div>

              <div className="nx-hint-wrap">
                {guest ? (
                  <p className="nx-hint-note">Подсказки доступны после входа в аккаунт.</p>
                ) : (
                  <>
                    <button className="nx-hint-trigger" type="button" onClick={() => {
                      const next = hints.find((hint) => !hint.purchased);
                      if (next) onOpenHint(next);
                    }}>
                      <Lightbulb size={15} /> <span>Нужна подсказка?</span> <ChevronRight size={14} />
                    </button>
                    {hints.map((hint) => hint.text ? <p key={hint.level} className="nx-hint-content">{hint.text}</p> : null)}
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

              <div className="nx-lesson-footer">
                <span><Clock3 size={14} /> ~ 5 минут</span><span className="nx-footer-dot" /><span>PHP 8.6</span>
                <Link href="/tasks" className="nx-next">Все задачи <ArrowRight size={14} /></Link>
              </div>
            </section>

            <section className="nx-editor" aria-label="Редактор кода">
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
              <div className="nx-editor-status"><span><span className="nx-status-light" /> PHP</span><span>UTF-8</span><span>{profileNick}</span></div>
              <div className="nx-editor-actions">
                <button className="nx-run-button" type="button" onClick={onSubmit} disabled={running}>
                  {running ? <Loader2 size={15} className="nx-spin" /> : <Play size={15} fill="currentColor" />}
                  {guestBlocked ? "Нужен аккаунт" : running ? "Проверка…" : "Отправить решение"} <span>⌘ ↵</span>
                </button>
                <button className="nx-editor-more" type="button" aria-label="Сбросить решение" onClick={onReset}><RotateCcw size={16} /></button>
              </div>
            </section>
          </div>

          <div className="nx-bottom-bar">
            <div className="nx-bottom-challenges">
              <span className="nx-bottom-label">ЗАДАЧИ МОДУЛЯ</span>
              {currentTasks.map((task) => (
                <span key={task.num} className={`nx-challenge-dot ${task.status}`} title={`Задача ${task.num}`}>
                  {task.status === "done" ? <Check size={12} /> : task.status === "locked" ? <LockKeyhole size={10} /> : task.num}
                </span>
              ))}
              <Link href="/tasks" className="nx-all-tasks">Все задачи <ListFilter size={13} /></Link>
            </div>
            <div className="nx-online-note"><Circle size={7} fill="currentColor" /> {guest ? "Гостевой режим · прогресс не сохраняется" : `Стрик ${streak} ${pluralDays(streak)}`}</div>
          </div>

          <section className="nx-card nx-tests-card" aria-label="Результаты тестов">
            <div className="nx-panel-head"><h3>Результаты тестов</h3><span className="nx-num">{tests.length} тестов</span></div>
            <div className="nx-table-scroll" role="region" aria-label="Результаты тестов" tabIndex={0}>
              <table className="nx-tests-table">
                <thead><tr><th>№</th><th>Вход</th><th>Ожидание</th><th>Получено</th><th>Статус</th><th>мс</th></tr></thead>
                <tbody>
                  {tests.map((test) => {
                    // Скрытый тест всегда маскируем: сервер и так не присылает input/expected/got.
                    const hidden = !test.is_open;
                    const status = test.status === "OK" ? "OK" : test.status === "FAIL" ? "FAIL" : test.status === "skipped" ? "пропущен" : test.status === "running" ? "выполняется" : "ожидает";
                    return (
                      <tr key={test.n}>
                        <td className="nx-num">{test.n}</td>
                        <td>{hidden ? "•••" : formatValue(test.input)}</td>
                        <td>{hidden ? "•••" : formatValue(test.expected)}</td>
                        <td>{hidden ? "•••" : formatValue(test.got)}</td>
                        <td className={`nx-status-${test.status.toLowerCase()}`}>{status}</td>
                        <td className="nx-num">{test.ms ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {verdict === "AC" && solutions.length > 0 ? (
            <section className="nx-card nx-tests-card" aria-label="Решения сообщества">
              <div className="nx-panel-head"><h3>Решения</h3></div>
              {solutions.map((solution) => (
                <article key={solution.title} className="nx-solution">
                  <h4>{solution.title}</h4><p>{solution.note}</p><pre>{solution.code}</pre>
                </article>
              ))}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
