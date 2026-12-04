/** Общий враппер страниц в новом стиле (версел). */
export function NxShell({ children }: { children: React.ReactNode }) {
  return <div className="nx-root">{children}</div>;
}
