import { chromium, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const OUT = path.resolve(process.cwd(), "../screenshots");

async function shot(page: Page, route: string, name: string, width = 1440, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const target = path.join(OUT, name);
  await page.screenshot({ path: target, type: "jpeg", quality: 82, fullPage: false });
  console.log(`SHOT  ${name}`);
}

async function main() {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // Регистрируем аккаунт для экранов с данными (рейтинг/профиль).
  const stamp = `${Date.now()}`.slice(-7);
  await page.goto(`${BASE}/auth/register`);
  await page.locator("#nick").fill(`final${stamp}`);
  await page.locator("#email").fill(`final${stamp}@php-ex.local`);
  await page.locator("#password").fill("FinalPass123!");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/track");

  await shot(page, "/", "final-01-home.jpeg");
  await shot(page, "/track", "final-02-track.jpeg");
  await shot(page, "/tasks", "final-03-catalog.jpeg");
  await shot(page, "/tasks/20", "final-04-task-idle.jpeg");
  await shot(page, "/learn/M4", "final-05-learn.jpeg");
  await shot(page, "/rating", "final-06-rating.jpeg");
  await shot(page, `/u/final${stamp}`, "final-07-profile.jpeg");
  await shot(page, "/auth/login", "final-08-auth-login.jpeg");

  // Гостевой диалог: чистая сессия, 3 решённые задачи.
  await page.goto(`${BASE}/api/auth/logout`, { method: "POST" }).catch(() => undefined);
  const guest = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  for (const id of [1, 2, 3]) {
    await guest.goto(`${BASE}/tasks/${id}`);
    await guest.waitForSelector(".monaco-editor textarea, .fallback-input", { timeout: 15000 });
    await guest.evaluate((code) => {
      (window as unknown as { monaco: { editor: { getModels: () => Array<{ setValue: (v: string) => void }> } } })
        .monaco.editor.getModels()[0].setValue(code);
    }, `<?php\nfunction ${id === 1 ? "hello(): string { return 'Hello, PHP!'; }" : id === 2 ? "add(int $a, int $b): int { return $a + $b; }" : "greet(string $n): string { return 'Привет, ' . $n . '!'; }"}`);
    await guest.getByRole("button", { name: /Отправить решение/ }).click();
    await guest.locator(".nx-verdict").filter({ hasText: "Решение принято" }).waitFor({ timeout: 30000 });
  }
  await shot(guest, "/tasks/4", "final-09-guest-dialog.jpeg");

  // Мобильный экран задачи.
  await shot(page, "/tasks/20", "final-10-mobile-task.jpeg", 375, 667);
  await browser.close();
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
