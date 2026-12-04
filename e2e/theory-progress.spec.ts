import { test, expect, type Page } from "@playwright/test";

/** Теория: шаг засчитывается только после AC в песочнице, код сохраняется. */

async function register(page: Page) {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 100000)}`;
  await page.goto("/auth/register");
  await page.locator("#nick").fill(`th${stamp}`);
  await page.locator("#email").fill(`th${stamp}@php-ex.local`);
  await page.locator("#password").fill("E2eStrongPass123!");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/track$/);
}

test("теория: навигация не засчитывает шаг, AC сохраняет галочку и код", async ({ page }) => {
  await register(page);
  await page.goto("/learn/M4");
  await expect(page.getByRole("heading", { name: "Индексированные массивы" })).toBeVisible();

  const dots = page.locator(".nx-screen-dot");
  await expect(dots).toHaveCount(12); // M4: 12 экранов
  await expect(dots.first()).toContainText("01");
  await expect(dots.first()).toContainText("Индексированные массивы");
  await expect(dots.nth(1)).toContainText("Ассоциативные массивы");
  await expect(dots.filter({ hasText: "✓" })).toHaveCount(0);

  // Переход по номерам и «Далее» не должен отмечать шаги.
  await dots.nth(1).click();
  await page.getByRole("button", { name: /Далее/ }).click();
  await page.getByRole("button", { name: /Назад/ }).click();
  await expect(page.locator(".nx-screen-dot.done")).toHaveCount(0);

  // Возвращаемся на первый экран — дальше проверяем именно его.
  await dots.nth(0).click();
  await expect(page.getByRole("heading", { name: "Индексированные массивы" })).toBeVisible();

  // Неверный вывод → WA, шаг не засчитан.
  const editor = page.locator(".nx-theory-input");
  await editor.fill('<?php echo "неверно\\n";');
  await page.getByRole("button", { name: "Запустить" }).click();
  await expect(page.locator(".nx-theory-out-label")).toContainText(/WA|вердикт/, { timeout: 20_000 });
  await expect(page.locator(".nx-theory-out-label")).not.toContainText("AC");
  await expect(page.locator(".nx-screen-dot.done")).toHaveCount(0);

  // Эталонный код модуля M4 · экран 1 → AC, галочка и сохранение.
  await editor.fill('<?php\n$nums = [10, 20, 30];\necho count($nums), " ", $nums[1], "\\n";');
  await page.getByRole("button", { name: "Запустить" }).click();
  await expect(page.locator(".nx-theory-out-label")).toContainText("AC", { timeout: 20_000 });
  await expect(page.locator(".nx-theory-out-label")).toContainText("сохранено");
  await expect(page.locator(".nx-theory-status")).toContainText("решено");

  // Галочка видна на неактивном шаге после перехода на следующий.
  await dots.nth(1).click();
  await expect(page.locator(".nx-screen-dot.done")).toHaveCount(1);
  await dots.nth(0).click();

  // После возврата на шаг отображается сохранённый код.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Индексированные массивы" })).toBeVisible();
  await expect(page.locator(".nx-theory-status")).toContainText("решено");
  await expect(page.locator(".nx-theory-input")).toHaveValue(/count\(\$nums\)/);
});
