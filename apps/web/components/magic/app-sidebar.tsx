"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiGetJsonSWR } from "@/lib/api-cache";
import { OFFLINE_TASKS, offlineProgress } from "@/lib/offline";

type TaskItem = {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  status: "new" | "in_progress" | "solved";
};

type TaskList = { tasks: TaskItem[]; total: number };
type Me = { nick?: string; rating?: number };
type Progress = { total: number; solved: number; percent: number };

const NAV = [
  { href: "/", label: "Главная" },
  { href: "/tasks", label: "Задачи" },
  { href: "/track", label: "Карта" },
  { href: "/learn/M0", label: "Теория" },
  { href: "/rating", label: "Рейтинг" },
] as const;

/** Названия модулей из БД (packages/db/prisma/seed/types.ts) — не выдумываем. */
const MODULES = [
  { slug: "M0", title: "Первый скрипт" },
  { slug: "M1", title: "Типы и операторы" },
  { slug: "M2", title: "Условия и циклы" },
  { slug: "M3", title: "Функции и match" },
  { slug: "M4", title: "Массивы (ядро)" },
  { slug: "M5", title: "Строки и regex" },
  { slug: "M6", title: "ООП: классы, enum, hooks" },
  { slug: "M7", title: "Данные: JSON, CSV, PDO" },
] as const;

const TASKS_URL = "/api/tasks/static";
const ME_URL = "/api/me";
const CACHE_TTL_MS = 15_000;
const STATIC_TTL_MS = 24 * 60 * 60 * 1000;

/** Статический экспорт без бэкенда / NEXT_PUBLIC_STATIC_EXPORT. */
const STATIC_MODE =
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" ||
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

/**
 * Module scope (client bundle only): progress survives remounts/navigation.
 * Server and browser keep separate instances, so this is SSR-safe.
 */
let tasksCache: { at: number; value: Map<string, Progress> } | null = null;
let tasksInFlight: Promise<Map<string, Progress>> | null = null;
let meCache: { at: number; value: Me | null } | null = null;
let meInFlight: Promise<Me | null> | null = null;

function computeProgress(items: TaskItem[], statuses: Record<number, string>): Map<string, Progress> {
  const result = new Map<string, Progress>();
  for (const { slug } of MODULES) result.set(slug, { total: 0, solved: 0, percent: 0 });
  for (const item of items) {
    const entry = result.get(item.module);
    if (!entry) continue;
    entry.total += 1;
    if ((statuses[item.id] ?? item.status) === "solved") entry.solved += 1;
  }
  for (const entry of result.values()) {
    entry.percent = entry.total > 0 ? Math.round((100 * entry.solved) / entry.total) : 0;
  }
  return result;
}

/** Короткий TTL + дедуп in-flight: повторные монтирования мгновенны. */
function loadProgress(signal: AbortSignal): Promise<Map<string, Progress>> {
  const now = Date.now();
  if (tasksCache && now - tasksCache.at < CACHE_TTL_MS) {
    return Promise.resolve(tasksCache.value);
  }
  if (tasksInFlight) return tasksInFlight;

  const request = (async () => {
    const [data, personal] = await Promise.all([
      apiGetJsonSWR<TaskList>(TASKS_URL, { ttlMs: STATIC_TTL_MS }).catch(() => ({
        tasks: OFFLINE_TASKS.map((task) => ({ id: task.id, title: task.title, module: task.module, difficulty: task.difficulty, status: "new" as const })),
        total: OFFLINE_TASKS.length,
      })),
      apiGetJsonSWR<{ tasks: Record<number, string> }>("/api/me/progress", { ttlMs: CACHE_TTL_MS }).catch(() => offlineProgress()),
    ]);
    if (!Array.isArray(data.tasks)) throw new Error("invalid payload");
    const value = computeProgress(data.tasks, personal?.tasks ?? {});
    tasksCache = { at: Date.now(), value };
    return value;
  })().finally(() => {
    tasksInFlight = null;
  });

  tasksInFlight = request;
  return request;
}

/** 401 (гость) — нормальный исход: кэшируем «нет профиля». */
function loadMe(signal: AbortSignal): Promise<Me | null> {
  const now = Date.now();
  if (meCache && now - meCache.at < CACHE_TTL_MS) {
    return Promise.resolve(meCache.value);
  }
  if (meInFlight) return meInFlight;

  const request = (async () => {
    try {
      const response = await fetch(ME_URL, { cache: "no-store", signal });
      if (!response.ok) {
        const value: Me | null = null;
        meCache = { at: Date.now(), value };
        return value;
      }
      const data = (await response.json()) as Me;
      const value: Me = { nick: data.nick, rating: data.rating };
      meCache = { at: Date.now(), value };
      return value;
    } catch {
      return null; // сеть недоступна — молча показываем гостя
    }
  })().finally(() => {
    meInFlight = null;
  });

  meInFlight = request;
  return request;
}

function isCurrent(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/tasks") return pathname === "/tasks" || pathname.startsWith("/tasks/");
  if (href === "/learn/M0") return pathname.startsWith("/learn");
  return pathname.startsWith(href);
}

/** Фиксированная левая навигация в стиле ytm-rs: разделы + прогресс M0–M7. */
export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [progress, setProgress] = useState<Map<string, Progress> | null>(
    () => tasksCache && Date.now() - tasksCache.at < CACHE_TTL_MS ? tasksCache.value : null,
  );
  const [me, setMe] = useState<Me | null>(
    () => meCache && Date.now() - meCache.at < CACHE_TTL_MS ? meCache.value : null,
  );
  const prefetched = useRef(new Set<string>());

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const refresh = () => {
      tasksCache = null;
      meCache = null;
      void loadProgress(controller.signal)
        .then((value) => { if (active) setProgress(value); })
        .catch(() => { /* без данных — полосы прогресса не показываем */ });
      void loadMe(controller.signal)
        .then((value) => { if (active) setMe(value); });
    };
    refresh();
    window.addEventListener("php-ex:auth-changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("php-ex:auth-changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  /** Prefetch только по наведению/фокусу, каждый href — один раз. */
  const prefetch = (href: string) => {
    if (prefetched.current.has(href)) return;
    prefetched.current.add(href);
    router.prefetch(href);
  };

  const prefetchProps = (href: string) => ({
    onPointerEnter: () => prefetch(href),
    onFocus: () => prefetch(href),
  });

  return (
    <aside className="magic-sidebar" aria-label="Боковая навигация">
      <Link href="/" className="magic-sidebar__brand" {...prefetchProps("/")}>
        <span className="magic-sidebar__brand-icon" aria-hidden="true">&lt;/&gt;</span>
        <span className="magic-sidebar__brand-name">phpex</span>
      </Link>

      <nav className="magic-sidebar__nav" aria-label="Разделы">
        {NAV.map((item) => {
          const current = isCurrent(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`magic-sidebar__link${current ? " is-active" : ""}`}
              aria-current={current ? "page" : undefined}
              {...prefetchProps(item.href)}
            >
              <span className="magic-sidebar__link-label">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <p className="magic-sidebar__section">МОДУЛИ</p>
      <ul className="magic-sidebar__modules">
        {MODULES.map((module) => {
          const href = `/tasks?module=${module.slug}`;
          const data = progress?.get(module.slug);
          const hasData = Boolean(data && data.total > 0);
          return (
            <li key={module.slug}>
              <Link href={href} className="magic-sidebar__module" {...prefetchProps(href)}>
                <span className="magic-sidebar__module-code">{module.slug}</span>
                <span className="magic-sidebar__module-title">{module.title}</span>
                {hasData ? (
                  <>
                    <span
                      className="magic-sidebar__module-meter"
                      aria-hidden="true"
                    ><i style={{ width: `${data!.percent}%` }} /></span>
                    <span className="magic-sidebar__module-count">
                      {data!.solved}/{data!.total}
                    </span>
                  </>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="magic-sidebar__user">
        {me?.nick ? (
          <Link href={`/u/${me.nick}`} className="magic-sidebar__user-link" {...prefetchProps(`/u/${me.nick}`)}>
            <span className="magic-sidebar__avatar" aria-hidden="true">{me.nick.slice(0, 1).toUpperCase()}</span>
            <span className="magic-sidebar__user-meta">
              <strong>{me.nick}</strong>
              {typeof me.rating === "number" ? <small>{me.rating} рейтинг</small> : null}
            </span>
          </Link>
        ) : STATIC_MODE ? (
          <Link href="/u/guest" className="magic-sidebar__local-badge" {...prefetchProps("/u/guest")}>
            <span className="magic-sidebar__local-dot" aria-hidden="true" />
            <span className="magic-sidebar__user-meta"><strong>Локальный режим · браузер</strong><small>Профиль →</small></span>
          </Link>
        ) : (
          <Link href="/auth/login" className="magic-sidebar__user-link" {...prefetchProps("/auth/login")}>
            <span className="magic-sidebar__avatar" aria-hidden="true">?</span>
            <span className="magic-sidebar__user-meta"><strong>Войти</strong></span>
          </Link>
        )}
      </div>
    </aside>
  );
}
