/**
 * Общий враппер страниц. `nx-mesh-shell` добавляет mesh-фон и тонкие слои.
 * `shellVariant="wide"` расширяет контент до 1120px (курс без сайдбара).
 */
export function NxShell({ children, shellVariant = "default" }: { children: React.ReactNode; shellVariant?: "default" | "wide" }) {
  return <div className={`nx-root nx-mesh-shell${shellVariant === "wide" ? " nx-shell-wide" : ""}`}>{children}</div>;
}
