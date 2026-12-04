import type { ReactNode } from "react";

interface PaperSketchProps {
  title?: string;
  subtitle?: string;
  slug?: string;
  fallbackSvg?: string;
  label?: string;
  children?: ReactNode;
}

/** Бумажный слой: лист бумаги с рукописной схемой. */
export function PaperSketch({ title, subtitle, slug, fallbackSvg, label, children }: PaperSketchProps) {
  const titleText = title ?? (slug ? `Схема модуля: ${slug}` : "Схема модуля");
  return (
    <figure className="paper rv" style={{ margin: 0 }}>
      <span className="paper-tape" aria-hidden="true" />
      <figcaption className="paper-title">
        {titleText}
        {subtitle ? <small>{subtitle}</small> : null}
      </figcaption>
      <svg viewBox="0 0 900 260" role="img" aria-label={label ?? titleText}>
        {fallbackSvg ? (
          <image
            href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(fallbackSvg)}`}
            width="100%"
            height="100%"
          />
        ) : null}
        {children}
      </svg>
    </figure>
  );
}
