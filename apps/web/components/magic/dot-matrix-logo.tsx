"use client";

import { useEffect, useRef } from "react";

/**
 * Декоративный логотип «phpex» из светящихся точек на canvas.
 *
 * Точки рядом с указателем увеличиваются, светлеют и окрашиваются в янтарь
 * (#FFA63D). Обычный Canvas 2D, без DOM-оверлеев и нестабильных API.
 * Текстовая альтернатива для скринридеров живёт в .nx-sr-only.
 */

export type DotMatrixLogoProps = { className?: string };

/** 5-row bitmap-шрифт: "1" — включённая точка, "0" — выключенная. */
const GLYPHS: Record<string, readonly string[]> = {
  p: ["1110", "1001", "1110", "1000", "1000"],
  h: ["1000", "1000", "1110", "1001", "1001"],
  e: ["0000", "1110", "1000", "1110", "0000"],
  x: ["0000", "1001", "0110", "1001", "0000"],
};

const WORD = "phpex";
const GLYPH_COLS = 4;
const GLYPH_ROWS = 5;
const SPACING = 1;
const DOT_GAP = 7;
const IDLE_RADIUS = 1.6;
const ACTIVE_RADIUS = 3.2;
const POINTER_RADIUS = 110;
const POINTER_LERP = 0.18;
const SETTLE_EPSILON = 0.25;

/** Жёстко заданные «тёплые» оттенки — без interpolate-color во время кадра. */
const AMBER_STEPS = [
  "rgba(255, 255, 255, 0.18)",
  "rgba(255, 216, 150, 0.55)",
  "rgba(255, 197, 107, 0.82)",
  "rgba(255, 166, 61, 0.98)",
] as const;

type Dot = { x: number; y: number };

function buildDots(width: number, height: number): Dot[] {
  const columns = WORD.length * GLYPH_COLS + (WORD.length - 1) * SPACING;
  const matrixWidth = (columns - 1) * DOT_GAP;
  const matrixHeight = (GLYPH_ROWS - 1) * DOT_GAP;
  const originX = (width - matrixWidth) / 2;
  const originY = (height - matrixHeight) / 2;
  const dots: Dot[] = [];

  for (let glyphIndex = 0; glyphIndex < WORD.length; glyphIndex++) {
    const bitmap = GLYPHS[WORD[glyphIndex]];
    if (!bitmap) continue;

    const glyphOffset = glyphIndex * (GLYPH_COLS + SPACING);
    for (let row = 0; row < GLYPH_ROWS; row++) {
      for (let col = 0; col < GLYPH_COLS; col++) {
        if (bitmap[row][col] !== "1") continue;
        dots.push({
          x: originX + (glyphOffset + col) * DOT_GAP,
          y: originY + row * DOT_GAP,
        });
      }
    }
  }

  return dots;
}

export function DotMatrixLogo({ className }: DotMatrixLogoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return; // Graceful degradation: остаётся только sr-only подпись.

    let width = 0;
    let height = 0;
    let dots: Dot[] = [];
    let frame = 0;
    let running = false;

    const pointer = { x: -9999, y: -9999 };
    const target = { x: -9999, y: -9999 };
    let active = false;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = motionQuery.matches;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = AMBER_STEPS[0];
      ctx.shadowBlur = 0;

      for (let i = 0; i < dots.length; i++) {
        const dot = dots[i];
        const dx = dot.x - pointer.x;
        const dy = dot.y - pointer.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const strength = reduced
          ? 0
          : Math.max(0, 1 - distance / POINTER_RADIUS);

        if (strength > 0) {
          const step = Math.min(
            AMBER_STEPS.length - 1,
            1 + Math.floor(strength * (AMBER_STEPS.length - 1)),
          );
          ctx.fillStyle = AMBER_STEPS[step];
          ctx.shadowColor = "rgba(255, 166, 61, 0.55)";
          ctx.shadowBlur = Math.min(8, 8 * strength);
          ctx.beginPath();
          ctx.arc(
            dot.x,
            dot.y,
            IDLE_RADIUS + (ACTIVE_RADIUS - IDLE_RADIUS) * strength,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        } else {
          ctx.fillStyle = AMBER_STEPS[0];
          ctx.shadowBlur = 0;
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, IDLE_RADIUS, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;
    };

    const tick = () => {
      if (!running) return;
      pointer.x += (target.x - pointer.x) * POINTER_LERP;
      pointer.y += (target.y - pointer.y) * POINTER_LERP;

      const settled =
        Math.abs(target.x - pointer.x) < SETTLE_EPSILON &&
        Math.abs(target.y - pointer.y) < SETTLE_EPSILON;

      if (settled) {
        pointer.x = target.x;
        pointer.y = target.y;
      }

      draw();

      if (!active && settled) {
        running = false;
        frame = 0;
        return;
      }
      frame = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (running || reduced) return;
      running = true;
      frame = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (reduced) return;
      const rect = container.getBoundingClientRect();
      target.x = event.clientX - rect.left;
      target.y = event.clientY - rect.top;
      active = true;
      if (!running) {
        // Первый кадр стартует из последнего известного положения,
        // чтобы не было «прыжка» точки из левого верхнего угла.
        pointer.x = target.x;
        pointer.y = target.y;
      }
      start();
    };

    const onPointerLeave = () => {
      active = false;
      if (reduced) {
        draw();
        return;
      }
      // Мягко уводим подсветку за пределы матрицы и останавливаем RAF.
      target.x = -POINTER_RADIUS * 2;
      target.y = -POINTER_RADIUS * 2;
      start();
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      reduced = event.matches;
      if (window.cancelAnimationFrame) window.cancelAnimationFrame(frame);
      frame = 0;
      running = false;
      active = false;
      pointer.x = -POINTER_RADIUS * 2;
      pointer.y = -POINTER_RADIUS * 2;
      target.x = pointer.x;
      target.y = pointer.y;
      draw(); // Статичный кадр без подсветки.
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const box = entry.contentRect;
      width = box.width;
      height = box.height;
      if (width <= 0 || height <= 0) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = buildDots(width, height);
      draw();
    });

    resizeObserver.observe(container);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", onPointerLeave);
    motionQuery.addEventListener("change", onMotionChange);

    if (reduced) {
      draw(); // Reduced motion: один статический кадр, без RAF и указателя.
    }

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div ref={containerRef} className={`magic-logo ${className ?? ""}`}>
      <canvas ref={canvasRef} className="magic-logo__canvas" aria-hidden="true" />
      <span className="nx-sr-only">
        phpex — PHP 8.6 учебная платформа
      </span>
    </div>
  );
}
