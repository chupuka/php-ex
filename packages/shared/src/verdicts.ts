/** Вердикты judge — §7.1 PRD. Код, подпись и иконка: вердикт Never только цветом. */
export const VERDICTS = {
  AC: { label: "Accepted", title: "Решение принято", icon: "✓", tone: "success" },
  WA: { label: "Wrong Answer", title: "Неверный ответ", icon: "✗", tone: "danger" },
  CE: { label: "Compile Error", title: "Ошибка синтаксиса", icon: "!", tone: "warning" },
  RE: { label: "Runtime Error", title: "Ошибка выполнения", icon: "!", tone: "runtime" },
  TLE: { label: "Time Limit", title: "Превышен лимит времени", icon: "◷", tone: "runtime" },
  ML: { label: "Memory Limit", title: "Превышен лимит памяти", icon: "▣", tone: "runtime" },
} as const;

export type VerdictCode = keyof typeof VERDICTS;
export type VerdictTone = (typeof VERDICTS)[VerdictCode]["tone"];

export const isVerdict = (value: string): value is VerdictCode =>
  Object.prototype.hasOwnProperty.call(VERDICTS, value);
