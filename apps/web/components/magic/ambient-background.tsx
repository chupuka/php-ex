"use client";

import { MatrixRain } from "@/components/magic/matrix-rain";

/**
 * v2.0: фоновый слой с 2–3 плавно переливающимися радиальными градиентами
 * (циан/индиго, opacity 0.08–0.12, blur 120px). Движение отключается при
 * prefers-reduced-motion: reduce. Базовый фон #08090D задаётся отдельно.
 */
export function AmbientBackground() {
  return (
    <div className="ambient-background" aria-hidden="true">
      <span className="ambient-background__blob ambient-background__blob--a" />
      <span className="ambient-background__blob ambient-background__blob--b" />
      <span className="ambient-background__blob ambient-background__blob--c" />
      <MatrixRain />
    </div>
  );
}
