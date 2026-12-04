import { chromium, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const SHOT_DIR = path.resolve(process.cwd(), "../screenshots");

async function capture(page: Page, name: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  // Даем анимациям (рост полос, проявление свечения hero) завершиться.
  await page.waitForTimeout(800);
  const target = path.join(SHOT_DIR, name);
  await page.screenshot({ path: target, type: "jpeg", quality: 82, fullPage: true });
  console.log(`SHOT  ${name}`);
}

async function main() {
  if (!fs.existsSync(SHOT_DIR)) fs.mkdirSync(SHOT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await capture(page, "landing-1440.jpeg", 1440, 900);
    await capture(page, "landing-390.jpeg", 390, 844);
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
