import { chromium } from "@playwright/test";

/** Контраст токенов v1.1 по WCAG 2.1 (отчёт для README). */
const PAIRS: Array<{ name: string; fg: string; bg: string; min: number }> = [
  { name: "--ink / --bg", fg: "#eef0fb", bg: "#0b0e1c", min: 4.5 },
  { name: "--ink / --surface", fg: "#eef0fb", bg: "#141936", min: 4.5 },
  { name: "--muted / --bg", fg: "#a6adcf", bg: "#0b0e1c", min: 4.5 },
  { name: "--muted / --surface", fg: "#a6adcf", bg: "#141936", min: 4.5 },
  { name: "--faint / --surface", fg: "#7c84ad", bg: "#141936", min: 4.5 },
  { name: "--cyan / --bg (UI/focus)", fg: "#3ee0ff", bg: "#0b0e1c", min: 3 },
  { name: "--php / --bg (UI)", fg: "#777bb4", bg: "#0b0e1c", min: 3 },
  { name: "--success / --surface", fg: "#3ddc97", bg: "#141936", min: 4.5 },
  { name: "--danger / --surface", fg: "#ff5470", bg: "#141936", min: 4.5 },
  { name: "--warning / --surface", fg: "#ffb224", bg: "#141936", min: 4.5 },
];

function luminance(hex: string): number {
  const rgb = hex.slice(1).match(/.{2}/g)!.map((v) => parseInt(v, 16) / 255);
  const [r, g, b] = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string): number {
  const l1 = luminance(a), l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function main() {
  const failures: string[] = [];
  console.log("Контраст токенов v1.1 (WCAG 2.1):");
  for (const pair of PAIRS) {
    const value = ratio(pair.fg, pair.bg);
    const ok = value >= pair.min;
    console.log(`${ok ? "PASS" : "FAIL"}  ${pair.name}: ${value.toFixed(2)}:1 (мин ${pair.min}:1)`);
    if (!ok) failures.push(pair.name);
  }
  // Соответствие реальных computed-стилей токенам.
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000", { waitUntil: "domcontentloaded" });
  const actual = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return {
      bg: s.getPropertyValue("--bg").trim(),
      surface: s.getPropertyValue("--surface").trim(),
      ink: s.getPropertyValue("--ink").trim(),
      muted: s.getPropertyValue("--muted").trim(),
    };
  });
  await browser.close();
  const expected = { bg: "#0b0e1c", surface: "#141936", ink: "#eef0fb", muted: "#a6adcf" };
  const tokensOk = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${tokensOk ? "PASS" : "FAIL"}  computed-токены совпадают с отчётом: ${JSON.stringify(actual)}`);
  if (!tokensOk) failures.push("computed tokens");
  if (failures.length) process.exitCode = 1;
  else console.log("\nContrast report passed");
}
void main();
