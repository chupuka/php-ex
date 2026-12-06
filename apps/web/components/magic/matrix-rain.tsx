"use client";

import { useEffect, useState } from "react";

const TOKENS = ["<?php", "|>", "??=", "clamp", "readonly"];
const DURATION_MS = 4000;
const COUNT = 24;

interface Drop {
  id: number;
  token: string;
  left: number;
  delay: number;
  duration: number;
}

/** Мягкий дождь из токенов PHP 8.6 поверх AmbientBackground (4 секунды). */
export function MatrixRain() {
  const [drops, setDrops] = useState<Drop[]>([]);

  useEffect(() => {
    const start = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setDrops(
        Array.from({ length: COUNT }, (_, id) => ({
          id,
          token: TOKENS[id % TOKENS.length],
          left: (id * 37) % 100,
          delay: ((id * 13) % 20) / 10,
          duration: 2.4 + ((id * 7) % 10) / 10,
        })),
      );
      window.setTimeout(() => setDrops([]), DURATION_MS);
    };
    window.addEventListener("php-ex:matrix", start);
    return () => window.removeEventListener("php-ex:matrix", start);
  }, []);

  if (drops.length === 0) return null;
  return (
    <div className="matrix-rain" aria-hidden="true">
      {drops.map((drop) => (
        <span
          key={drop.id}
          className="matrix-rain__token"
          style={{
            left: `${drop.left}%`,
            animationDelay: `${drop.delay}s`,
            animationDuration: `${drop.duration}s`,
          }}
        >
          {drop.token}
        </span>
      ))}
    </div>
  );
}
