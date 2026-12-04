"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiGetJsonSWR } from "@/lib/api-cache";
import { OFFLINE_TASKS } from "@/lib/offline";

type TaskItem = {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  solved_percent: number;
  status: "new" | "in_progress" | "solved";
};

type TaskList = { tasks: TaskItem[]; total: number };

const MODULES = ["M0", "M1", "M2", "M3", "M4", "M5", "M6", "M7"] as const;
const MAX_RESULTS = 8;

/** Плавающая док-панель «быстрый переход»: / или Ctrl/Cmd+K открывают нативный <dialog>. */
export function CommandDock() {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const loadedRef = useRef(false);
  const loadingRef = useRef(false);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const loadTasks = useCallback(async () => {
    if (loadedRef.current || loadingRef.current) return;
    loadingRef.current = true;
    setError(false);
    try {
      const data = await apiGetJsonSWR<TaskList>("/api/tasks/static", { ttlMs: 24 * 60 * 60 * 1000 })
        .catch(() => ({
          tasks: OFFLINE_TASKS.map((task) => ({
            id: task.id, title: task.title, module: task.module, difficulty: task.difficulty,
            solved_percent: 0, status: "new" as const,
          })),
          total: OFFLINE_TASKS.length,
        }));
      if (!Array.isArray(data.tasks)) throw new Error("invalid payload");
      setTasks(data.tasks);
      loadedRef.current = true;
    } catch {
      setError(true);
    } finally {
      loadingRef.current = false;
    }
  }, []);

  const openDialog = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setQuery("");
    setActiveIndex(0);
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const dialog = dialogRef.current;
      if (dialog?.open) return; // нативный диалог сам обрабатывает Esc и фокус
      const target = event.target;
      if (target instanceof Element && target.closest(".monaco-editor, .nx-editor-body")) return;

      const key = event.key;
      const isShortcut = (event.ctrlKey || event.metaKey) && key.toLowerCase() === "k";
      const isSlash = key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
      if (!isShortcut && !isSlash) return;

      if (isSlash && target instanceof HTMLElement) {
        const tag = target.tagName.toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable) return;
      }

      event.preventDefault();
      openDialog();
    };

    const onOpenRequest = () => openDialog();
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("php-ex:open-command", onOpenRequest);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("php-ex:open-command", onOpenRequest);
    };
  }, [openDialog]);

  const term = query.trim().toLowerCase();
  const matches = tasks.filter((task) => {
    if (!term) return true;
    return (
      String(task.id).includes(term) ||
      task.title.toLowerCase().includes(term) ||
      task.module.toLowerCase().includes(term)
    );
  });
  const results = matches.slice(0, MAX_RESULTS);
  const showModules = !term || /^m[0-7]$/.test(term);
  const actionCount = (showModules ? MODULES.length : 0) + 1; // случайная задача всегда доступна
  const itemCount = results.length + actionCount;

  const closeDialog = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  const onKeyDownDialog = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (itemCount === 0) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => (current + step + itemCount) % itemCount);
      return;
    }
    if (event.key === "Enter" && (event.target === searchRef.current)) {
      if (itemCount === 0) return;
      event.preventDefault();
      const node = dialogRef.current?.querySelector<HTMLElement>(
        `[data-result-index="${activeIndex}"]`,
      );
      node?.click();
    }
  };

  const pickRandom = () => {
    if (tasks.length === 0) return;
    const task = tasks[Math.floor(Math.random() * tasks.length)];
    router.push(`/tasks/${task.id}`);
    closeDialog();
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        className="magic-cmd"
        aria-labelledby="magic-cmd-title"
        closedby="any"
        onKeyDown={onKeyDownDialog}
      >
        <h1 id="magic-cmd-title" className="nx-sr-only">Быстрый переход</h1>
        <div className="magic-cmd__head">
          <input
            ref={searchRef}
            type="search"
            autoComplete="off"
            autoFocus
            placeholder="Задача №, название или модуль…"
            aria-label="Поиск задач и модулей"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
          />
          <button type="button" className="magic-cmd__close" onClick={closeDialog} aria-label="Закрыть">
            Esc
          </button>
        </div>

        <p className="magic-cmd__count nx-sr-only" aria-live="polite">
          {tasks.length > 0 ? `Найдено: ${itemCount}` : ""}
        </p>

        <div className="magic-cmd__results">
          {error ? (
            <div className="magic-cmd__state">
              <span>Не удалось загрузить задачи</span>
              <button type="button" onClick={() => void loadTasks()}>Повторить</button>
            </div>
          ) : (
            <>
              {results.length === 0 && <p className="magic-cmd__empty">Ничего не найдено</p>}

              {results.map((task, index) => (
                <Link
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  className={`magic-cmd__row${activeIndex === index ? " is-active" : ""}`}
                  data-result-index={index}
                  aria-current={activeIndex === index ? "true" : undefined}
                  onClick={closeDialog}
                >
                  <span className="magic-cmd__num">{String(task.id).padStart(3, "0")}</span>
                  <span className="magic-cmd__title">{task.title}</span>
                  <span className="magic-cmd__module">{task.module}</span>
                </Link>
              ))}

              {showModules && MODULES.map((module, offset) => {
                const index = results.length + offset;
                return (
                  <Link
                    key={module}
                    href={`/tasks?module=${module}`}
                    className={`magic-cmd__row magic-cmd__row--module${activeIndex === index ? " is-active" : ""}`}
                    data-result-index={index}
                    aria-current={activeIndex === index ? "true" : undefined}
                    onClick={closeDialog}
                  >
                    <span className="magic-cmd__num">{module}</span>
                    <span className="magic-cmd__title">Модуль {module}</span>
                    <span className="magic-cmd__module">→</span>
                  </Link>
                );
              })}

              <button
                type="button"
                className={`magic-cmd__random${activeIndex === results.length + actionCount - 1 ? " is-active" : ""}`}
                data-result-index={results.length + actionCount - 1}
                aria-current={activeIndex === results.length + actionCount - 1 ? "true" : undefined}
                onClick={pickRandom}
              >
                Случайная задача <kbd>↵</kbd>
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
