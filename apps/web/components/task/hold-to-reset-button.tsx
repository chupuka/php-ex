"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

const HOLD_MS = 550;

/** Кнопка «Сброс»: код сбрасывается только после удержания 550 мс. */
export function HoldToResetButton({ onReset }: { onReset: () => void }) {
  const [progress, setProgress] = useState(0);
  const [pulse, setPulse] = useState(false);
  const startRef = useRef(0);
  const rafRef = useRef(0);
  const holdingRef = useRef(false);

  const cancel = useCallback(() => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    window.cancelAnimationFrame(rafRef.current);
    // Плавный откат прогресса.
    const from = progress;
    const started = performance.now();
    const rollback = (now: number) => {
      const t = Math.min(1, (now - started) / 180);
      setProgress(from * (1 - t));
      if (t < 1) rafRef.current = window.requestAnimationFrame(rollback);
      else setProgress(0);
    };
    rafRef.current = window.requestAnimationFrame(rollback);
  }, [progress]);

  const start = useCallback(() => {
    if (holdingRef.current) return;
    holdingRef.current = true;
    startRef.current = performance.now();
    const tick = (now: number) => {
      const next = Math.min(1, (now - startRef.current) / HOLD_MS);
      setProgress(next);
      if (next < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }
      holdingRef.current = false;
      setProgress(0);
      setPulse(true);
      onReset();
      window.setTimeout(() => setPulse(false), 260);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [onReset]);

  useEffect(() => () => window.cancelAnimationFrame(rafRef.current), []);

  return (
    <button
      type="button"
      className={`nx-reset-button nx-reset-button--hold${pulse ? " is-pulsing" : ""}`}
      title="Удерживайте 550 мс, чтобы сбросить код"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onPointerLeave={cancel}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
          event.preventDefault();
          if (!event.repeat) start();
        }
      }}
      onKeyUp={(event) => {
        if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") cancel();
      }}
      onClick={(event) => event.preventDefault()}
    >
      <span className="nx-reset-button__fill" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      <RotateCcw size={14} className="nx-reset-button__icon" />
      <span className="nx-reset-button__label">Сброс</span>
      <span className="nx-sr-only">Удерживайте 550 миллисекунд, чтобы сбросить решение</span>
    </button>
  );
}
