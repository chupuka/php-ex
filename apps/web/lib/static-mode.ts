/**
 * v2.0 (4): статический демо-режим (GitHub Pages, без API-бэкенда).
 * `NEXT_PUBLIC_STATIC_DEMO=1` (или `NEXT_PUBLIC_STATIC_EXPORT=1`).
 * При отсутствии API немедленно отдаём предзагруженный статический JSON без `loading`.
 */
export const STATIC_DEMO =
  process.env.NEXT_PUBLIC_STATIC_DEMO === "1" ||
  process.env.NEXT_PUBLIC_STATIC_DEMO === "true" ||
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" ||
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";
