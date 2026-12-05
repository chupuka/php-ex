"use client";

import { useEffect, useState } from "react";
import { safeFetch } from "@/lib/api";

interface ActivityEntry {
  date: string;
  delta?: number;
}

interface MePayload {
  history?: ActivityEntry[];
  streak?: number;
}

const CELLS = 84; // 12 недель × 7 дней
const DAY_MS = 86_400_000;

function startOfUtcDay(date: Date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** Компактная тепловая карта активности в янтарных оттенках. Данные — из /api/me (история вердиктов). */
export function ActivityHeatmap({ compact = false }: { compact?: boolean }) {
  const [counts, setCounts] = useState<number[] | null>(null);
  const [guest, setGuest] = useState(false);

  useEffect(() => {
    let active = true;
    void safeFetch<MePayload | null>("/api/me", null)
      .then((data) => {
        if (!active) return;
        if (!data) { setGuest(true); return; }
        const today = startOfUtcDay(new Date());
        const days = Array.from({ length: CELLS }, (_, index) => (today - (CELLS - 1 - index) * DAY_MS) / DAY_MS);
        const tally = new Map<number, number>();
        for (const entry of data.history ?? []) {
          const time = Date.parse(entry.date);
          if (!Number.isFinite(time)) continue;
          const day = startOfUtcDay(new Date(time)) / DAY_MS;
          if (day >= days[0] && day <= days[CELLS - 1]) {
            tally.set(day, (tally.get(day) ?? 0) + 1);
          }
        }
        if (active) setCounts(days.map((day) => tally.get(day) ?? 0));
      });
    return () => { active = false; };
  }, []);

  const cells = counts ?? Array.from({ length: CELLS }, () => 0);
  const activeDays = counts?.filter((value) => value > 0).length ?? 0;

  return (
    <div className={`magic-heat${compact ? " magic-heat--compact" : ""}`}>
      <div className="magic-heat__head">
        <span>Активность · 12 недель</span>
        <span>{guest ? "войдите, чтобы вести" : `${activeDays} активных дней`}</span>
      </div>
      <div className="magic-heat__grid" role="img" aria-label={guest ? "Тепловая карта активности доступна после входа" : `${activeDays} активных дней за последние 12 недель`}>
        {cells.map((count, index) => (
          <i key={index} className="magic-heat__cell" data-level={count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : 3} />
        ))}
      </div>
      <div className="magic-heat__legend"><span>меньше</span><i data-level="0" /><i data-level="1" /><i data-level="2" /><i data-level="3" /><span>больше</span></div>
    </div>
  );
}
