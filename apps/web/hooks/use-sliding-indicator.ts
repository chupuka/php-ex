"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface IndicatorStyle {
  left: number;
  width: number;
}

/**
 * Скользящая подложка под активным табом.
 * Позиция и ширина считаются через offsetLeft/offsetWidth активной кнопки
 * (aria-selected="true") и пересчитываются при смене таба/размерах.
 */
export function useSlidingIndicator<T extends HTMLElement>(activeKey: string | number) {
  const listRef = useRef<T | null>(null);
  const [indicator, setIndicator] = useState<IndicatorStyle>({ left: 0, width: 0 });

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const active = list.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!active) return;
    setIndicator({ left: active.offsetLeft, width: active.offsetWidth });
  }, []);

  useEffect(() => {
    // Первый замер — после того, как браузер применил шрифты/разметку.
    const frame = window.requestAnimationFrame(measure);
    const list = listRef.current;
    if (!list) return () => window.cancelAnimationFrame(frame);
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    list.querySelectorAll<HTMLElement>("[role='tab']").forEach((tab) => observer.observe(tab));
    window.addEventListener("resize", measure);
    // Дополнительный замер на случай, что табы появились позже (гидратация/шрифты).
    const retry = window.setTimeout(measure, 120);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(retry);
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [activeKey, measure]);

  return { listRef, indicator };
}
