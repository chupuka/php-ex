/**
 * Общий враппер страниц. `nx-mesh-shell` добавляет единый mesh-фон
 * (body::before из mesh-glass.css) и тонкие полупрозрачные слои.
 */
export function NxShell({ children }: { children: React.ReactNode }) {
  return <div className="nx-root nx-mesh-shell">{children}</div>;
}
