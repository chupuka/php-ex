/** Префикс подпапки репозитория для GitHub Pages (Next.js basePath). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, "") ?? "";

/** Добавляет basePath к пути для places, где Next.js Link его не подставляет. */
export function withBase(path: string): string {
  if (!BASE_PATH) return path;
  if (path === "/") return `${BASE_PATH}/`;
  if (path.startsWith(`${BASE_PATH}/`) || path.startsWith(`${BASE_PATH}?`)) return path;
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}
