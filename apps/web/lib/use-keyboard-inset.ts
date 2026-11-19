"use client";

import { useEffect } from "react";

/**
 * Держит --kb-inset в синхроне с visualViewport: при открытии мобильной клавиатуры
 * sticky-футер редактора остаётся выше неё (PRD §4.8 / T13).
 */
export function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const hidden = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      document.documentElement.style.setProperty("--kb-inset", `${Math.round(hidden)}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      document.documentElement.style.setProperty("--kb-inset", "0px");
    };
  }, []);
}
