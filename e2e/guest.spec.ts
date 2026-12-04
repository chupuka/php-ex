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
    await page.getByRole("button", { name: /Отправить решение/ }).click();
    await expect(page.locator(".nx-verdict")).toContainText("Решение принято", { timeout: 30_000 });
    // Гость: вердикт виден, но нет "+" рядом (нет рейтинга).
    await expect(page.locator(".nx-legal")).toContainText("Войди, чтобы сохранить прогресс");
  }

  // 4-я задача: модалка нативного dialog (может открыться сразу при загрузке).
  await page.goto("/tasks/4");
  const dialog = page.locator("dialog.auth-dialog");
  if (await dialog.isVisible()) {
    await dialog.getByRole("button", { name: "Позже" }).click();
    await expect(dialog).toBeHidden();
  }
  await setEditor(page, SOLUTIONS[4]);
  await page.getByRole("button", { name: /Отправить решение|Нужен аккаунт/ }).click();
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
  // Перенесённые AC — +30 в рейтинге (Nx: строка «Рейтинг» в сайдбаре /track).
  const trackRating = page.locator(".nx-aside-rule").filter({ hasText: "Рейтинг" });
  await expect(trackRating).toContainText("+30");

  await page.goto("/rating");
  await expect(page.locator("tr.nx-me")).toContainText("+30");

  // Повторный login не дублирует очки.
  const email = `guest${stamp}@php-ex.local`;
  await page.goto("/auth/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("E2eStrongPass123!");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/track$/);
  const trackRatingAfterLogin = page.locator(".nx-aside-rule").filter({ hasText: "Рейтинг" });
  await expect(trackRatingAfterLogin).toContainText("+30");
  await expect(trackRatingAfterLogin).not.toContainText("+60");
});
