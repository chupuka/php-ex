const dayKey = (value: Date | string) => new Date(value).toISOString().slice(0, 10);

/** Стрик в днях, гранулярность UTC. Вызывается только при первой AC по задаче. */
export function nextStreak(
  lastAcDate: Date | string | null,
  streak: number,
  now: Date = new Date(),
): number {
  if (!lastAcDate) return 1;
  const today = dayKey(now);
  const last = dayKey(lastAcDate);
  if (last === today) return streak;
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000));
  return last === yesterday ? streak + 1 : 1;
}
