"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OFFLINE_TASKS } from "@/lib/offline";
import { withBase } from "@/lib/base-path";

/**
 * Клиентская часть главной: CTA «Начать с 1-й задачи» / «Продолжить с №N»
 * и персональный прогресс в карточках модулей (localStorage в static-режиме).
 */
export function HomeCta() {
  const [href, setHref] = useState(withBase("/tasks/1"));
  const [label, setLabel] = useState("Начать с 1-й задачи");

  useEffect(() => {
    const refresh = () => {
      try {
        const raw = window.localStorage.getItem("php-ex:offline:solved");
        const solved = new Set(Object.keys(raw ? (JSON.parse(raw) as Record<string, string>) : {}).map(Number));
        const next = OFFLINE_TASKS.find((task) => !solved.has(task.id));
        if (next && next.id !== 1) {
          setHref(withBase(`/tasks/${next.id}`));
          setLabel(`Продолжить с задачи ${next.id}`);
        } else if (next) {
          setHref(withBase("/tasks/1"));
          setLabel("Начать с 1-й задачи");
        } else {
          setHref(withBase("/tasks"));
          setLabel("Все задачи решены");
        }
      } catch {
        // битый localStorage — оставляем дефолт
      }
    };
    refresh();
    window.addEventListener("php-ex:auth-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("php-ex:auth-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return (
    <Link className="home-tui__btn home-tui__btn--primary" href={href}>
      {label}
    </Link>
  );
}

export function HomeModuleProgress({ slug, basePercent }: { slug: string; basePercent: number }) {
  const [percent, setPercent] = useState(basePercent);

  useEffect(() => {
    const refresh = () => {
      try {
        const raw = window.localStorage.getItem("php-ex:offline:solved");
        const solved = new Set(Object.keys(raw ? (JSON.parse(raw) as Record<string, string>) : {}).map(Number));
        const ids = OFFLINE_TASKS.filter((task) => task.module === slug);
        const mine = ids.filter((task) => solved.has(task.id)).length;
        // Показываем личный прогресс, если он есть; иначе -
        // агрегированную статистику курса.
        if (mine > 0) setPercent(Math.round((100 * mine) / ids.length));
      } catch {
        // оставляем базовое значение
      }
    };
    refresh();
    window.addEventListener("php-ex:auth-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("php-ex:auth-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [slug, basePercent]);

  return (
    <>
      <span className="home-tui__modulepct">{percent}%</span>
      <i className="home-tui__modulemeter" aria-hidden="true"><em style={{ width: `${percent}%` }} /></i>
    </>
  );
}
