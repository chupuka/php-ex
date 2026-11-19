import { test, expect, type Page } from "@playwright/test";
import { SOLUTIONS } from "./fixtures";

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function setEditor(page: Page, code: string) {
  await page.waitForSelector(".monaco-editor textarea, .fallback-input", { timeout: 20_000 });
  const monaco = page.locator(".monaco-editor textarea");
  if (await monaco.count()) {
    await page.evaluate((value) => {
      (window as unknown as { monaco: { editor: { getModels: () => Array<{ setValue: (v: string) => void }> } } })
        .monaco.editor.getModels()[0].setValue(value);
    }, code);
  } else {
    await page.locator(".fallback-input").fill(code);
  }
}

test("гость: 3 AC без рейтинга → 4-я модалка → регистрация переносит +30 → login идемпотентен", async ({ page }) => {
  for (const taskId of [1, 2, 3]) {
    await page.goto(`/tasks/${taskId}`);
    await setEditor(page, SOLUTIONS[taskId]);
    await page.getByRole("button", { name: /Проверить/ }).click();
    await expect(page.locator(".verdict-banner")).toContainText("Решение принято", { timeout: 30_000 });
    await expect(page.locator(".verdict-banner")).not.toContainText("+");
  }

  // 4-я задача: модалка нативного dialog (может открыться сразу при загрузке).
  await page.goto("/tasks/4");
  const dialog = page.locator("dialog.auth-dialog");
  if (await dialog.isVisible()) {
    await dialog.getByRole("button", { name: "Позже" }).click();
    await expect(dialog).toBeHidden();
  }
  await setEditor(page, SOLUTIONS[4]);
  await page.getByRole("button", { name: /Проверить|Нужен аккаунт/ }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Создайте аккаунт, чтобы сохранить прогресс и рейтинг");
  // «Позже» не снимает блок.
  await dialog.getByRole("button", { name: "Позже" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: /Нужен аккаунт/ })).toBeVisible();

  // Регистрация переносит 3 гостевых AC.
  const stamp = unique();
  await page.goto("/auth/register");
  await page.locator("#nick").fill(`guest${stamp}`);
  await page.locator("#email").fill(`guest${stamp}@php-ex.local`);
  await page.locator("#password").fill("E2eStrongPass123!");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/track$/);
  await expect(page.locator(".sidebar-list")).toContainText("+30");

  await page.goto("/rating");
  await expect(page.locator("tr.me-row")).toContainText("+30");

  // Повторный login не дублирует очки.
  const email = `guest${stamp}@php-ex.local`;
  await page.goto("/auth/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("E2eStrongPass123!");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/track$/);
  await expect(page.locator(".sidebar-list")).toContainText("+30");
  await expect(page.locator(".sidebar-list")).not.toContainText("+60");
});
