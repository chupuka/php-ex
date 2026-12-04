import path from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const SHOT_DIR = path.resolve(process.cwd(), "../screenshots");

const PAGES = [
  { name: "tasks", path: "/tasks", width: 1440, height: 900 },
  { name: "track", path: "/track", width: 1440, height: 900 },
  { name: "learn", path: "/learn/M4", width: 1440, height: 900 },
  { name: "rating", path: "/rating", width: 1440, height: 900 },
  { name: "task", path: "/tasks/20", width: 1440, height: 900 },
  { name: "task-mobile", path: "/tasks/20", width: 390, height: 844 },
] as const;

async function main() {
  const browser = await chromium.launch();
  for (const shot of PAGES) {
    const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height } });
    try {
      await page.goto(`${BASE}${shot.path}`, { waitUntil: "networkidle", timeout: 60_000 });
      await page.waitForTimeout(800);
      const file = path.join(SHOT_DIR, `page-${shot.name}.jpeg`);
      await page.screenshot({ path: file, type: "jpeg", quality: 82, fullPage: shot.name !== "task" && shot.name !== "task-mobile" });
      console.log(`SHOT  ${path.basename(file)}`);
    } finally {
      await page.close();
    }
  }
  await browser.close();
}

void main();
