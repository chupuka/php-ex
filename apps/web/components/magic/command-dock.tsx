"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { safeFetch } from "@/lib/api";
import { INDEX_TASKS, offlineSolved } from "@/lib/catalog-index";


type TaskItem = {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  solved_percent: number;
  status: "new" | "in_progress" | "solved";
};

type TaskList = { tasks: TaskItem[]; total: number };

const MAX_RESULTS = 8;
/** Пустой запрос: 5–6 рекомендованных / первых нерешённых задач. */
const RECOMMENDED = 6;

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
  // Локальный прогресс читаем только после маунта: на сервере localStorage
  // недоступен, и чтение во время рендера ломает гидратацию рекомендаций.
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const loadTasks = useCallback(async () => {
    if (loadedRef.current || loadingRef.current) return;
    loadingRef.current = true;
    setError(false);
    try {
      const data = await safeFetch<TaskList>("/api/tasks/static", {
        tasks: INDEX_TASKS.map((task) => ({
          id: task.id, title: task.title, module: task.module, difficulty: task.difficulty,
          solved_percent: 0, status: "new" as const,
        })),
        total: INDEX_TASKS.length,
      });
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
  const matrixMode = term === "php86" || term === "matrix";
  // SSR и первый клиентский рендер видят пустой набор — как на сервере.
  const solvedIds = mounted ? offlineSolved() : new Set<number>();
  const isUnsolved = (task: TaskItem) => task.status !== "solved" && !solvedIds.has(task.id);
  // Пока задачи грузятся / API недоступен — оффлайн-снимок, не «Ничего не найдено».
  const pool: TaskItem[] = tasks.length > 0
    ? tasks
    : INDEX_TASKS.map((task) => ({
        id: task.id, title: task.title, module: task.module, difficulty: task.difficulty,
        solved_percent: 0, status: "new" as const,
      }));
  let results: TaskItem[];
  if (!term) {
    // Пустой запрос НЕ дублирует M0–M7 из левого меню:
    // сразу 5–6 рекомендованных / первых нерешённых задач с быстрым переходом по Enter.
    const unsolved = pool.filter(isUnsolved);
    results = (unsolved.length > 0 ? unsolved : pool).slice(0, RECOMMENDED);
  } else {
    results = pool.filter((task) => {
      return (
        String(task.id).includes(term) ||
        task.title.toLowerCase().includes(term) ||
        task.module.toLowerCase().includes(term)
      );
    }).slice(0, MAX_RESULTS);
  }
  const actionCount = matrixMode ? 2 : 1; // секретный пункт + случайная задача
  const itemCount = results.length + actionCount;

  const activateMatrix = () => {
    window.dispatchEvent(new Event("php-ex:matrix"));
    closeDialog();
  };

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
              {results.length === 0 && term && !matrixMode ? <p className="magic-cmd__empty">Ничего не найдено</p> : null}

              {matrixMode ? (
                <button
                  type="button"
                  className={`magic-cmd__matrix${activeIndex === 0 ? " is-active" : ""}`}
                  data-result-index={0}
                  aria-current={activeIndex === 0 ? "true" : undefined}
                  onClick={activateMatrix}
                >
                  <span aria-hidden="true">⌘</span> Режим матрицы PHP 8.6 <kbd>↵</kbd>
                </button>
              ) : null}

              {results.map((task, index) => {
                const resultIndex = index + (matrixMode ? 1 : 0);
                return (
                <Link
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  className={`magic-cmd__row${activeIndex === resultIndex ? " is-active" : ""}`}
                  data-result-index={resultIndex}
                  aria-current={activeIndex === resultIndex ? "true" : undefined}
                  onClick={closeDialog}
                >
                  <span className="magic-cmd__num">{String(task.id).padStart(3, "0")}</span>
                  <span className="magic-cmd__title">{task.title}</span>
                  <span className="magic-cmd__module">{task.module}</span>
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
