import { nextStreak } from "@php-ex/shared";

const now = new Date("2026-11-19T12:00:00Z");
const cases: Array<{ label: string; last: string | null; streak: number; expected: number }> = [
  { label: "вчера → streak + 1", last: "2026-11-18T09:00:00Z", streak: 3, expected: 4 },
  { label: "сегодня → без изменений", last: "2026-11-19T08:00:00Z", streak: 4, expected: 4 },
  { label: "разрыв 2 дня → 1", last: "2026-11-17T08:00:00Z", streak: 7, expected: 1 },
  { label: "первая AC → 1", last: null, streak: 0, expected: 1 },
];

let failed = 0;
for (const test of cases) {
  const actual = nextStreak(test.last, test.streak, now);
  const ok = actual === test.expected;
  console.log(`${ok ? "PASS" : "FAIL"}  ${test.label}: ${actual} (ожидалось ${test.expected})`);
  if (!ok) failed++;
}
process.exitCode = failed ? 1 : 0;
