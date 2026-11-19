import type { ReactNode } from "react";

interface PaperSketchProps {
  title: string;
  subtitle?: string;
  label: string;
  children: ReactNode;
}

/** Бумажный слой PRD §4.6: PaperSketch. Без rough.js рисуется обычный SVG — экран не ломается. */
export function PaperSketch({ title, subtitle, label, children }: PaperSketchProps) {
  return (
    <figure className="paper rv" style={{ margin: 0 }}>
      <span className="paper-tape" aria-hidden="true" />
      <figcaption className="paper-title">
        {title}
        {subtitle ? <small>{subtitle}</small> : null}
      </figcaption>
      <svg viewBox="0 0 900 230" role="img" aria-label={label}>
        {children}
      </svg>
    </figure>
  );
}
