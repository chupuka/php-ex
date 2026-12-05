"use client";

import { useCallback, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * v2.0: `<SpotlightCard>` — подсвечивает рамку и фон карточки мягким
 * радиальным свечением под курсором. Отслеживание onMouseMove через
 * CSS-переменные `--mouse-x` / `--mouse-y`. Отключается при reduced-motion
 * (CSS) и не мешает клавиатуре.
 */
export function SpotlightCard({
  children,
  className = "",
  as: Tag = "div",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
} & Record<string, unknown>) {
  const ref = useRef<HTMLElement | null>(null);

  const onMouseMove = useCallback((event: React.MouseEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mouse-x", `${event.clientX - rect.left}px`);
    el.style.setProperty("--mouse-y", `${event.clientY - rect.top}px`);
  }, []);

  const onMouseLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove("is-spotlit");
  }, []);

  const onMouseEnter = useCallback(() => {
    ref.current?.classList.add("is-spotlit");
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={`nx-spotlight-card ${className}`.trim()}
      onMouseMove={onMouseMove}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ "--mouse-x": "50%", "--mouse-y": "50%" } as CSSProperties}
      {...(rest as object)}
    >
      {children}
    </Tag>
  );
}
