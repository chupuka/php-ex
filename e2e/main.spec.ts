import { test, expect, type Page } from "@playwright/test";
import { SOLUTIONS } from "./fixtures";

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function registerViaUi(page: Page) {
  const stamp = unique();
  const nick = `e2e${stamp}`;
  const email = `e2e${stamp}@php-ex.local`;
  await page.goto("/auth/register");
  await page.locator("#nick").fill(nick);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("E2eStrongPass123!");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/track$/);
  return { nick, email };
}

async function setEditor(page: Page, code: string) {
  await page.waitForSelector(".monaco-editor textarea, .fallback-input", { timeout: 20_000 });
  const monaco = page.locator(".monaco-editor textarea");
  if (await monaco.count()) {
    await page.waitForFunction(() => Boolean((window as { monaco?: { editor?: { getModels?: () => Array<{ setValue: (v: string) => void }> } } }).monaco?.editor?.getModels?.()?.length));
    await page.evaluate((value) => {
      (window as unknown as { monaco: { editor: { getModels: () => Array<{ setValue: (v: string) => void }> } } })
        .monaco.editor.getModels()[0].setValue(value);
    }, code);
  } else {
    const fallback = page.locator(".fallback-input");
    await fallback.fill(code);
  }
}

async function submitAndWait(page: Page) {
  await page.getByRole("button", { name: /Проверить/ }).click();
  await expect(page.locator(".verdict-banner")).toContainText(/принято|неверный|ошибка|превышен/i, { timeout: 30_000 });
  return (await page.locator(".verdict-banner").innerText());
}

test("сценарий §15: регистрация → AC 20 → +20 → рейтинг → WA diff", async ({ page }) => {
  await registerViaUi(page);

  await page.goto("/tasks/20");
  const good = SOLUTIONS[20];
  await setEditor(page, good);
  const ac = await submitAndWait(page);
  expect(ac).toContain("Решение принято");
  expect(ac).toContain("6 из 6");
  expect(ac).toContain("+20");

  await page.goto("/rating");
  await expect(page.locator("table.task-table")).toContainText(/e2e\d+/);
  const meRow = page.locator("tr.me-row");
  await expect(meRow).toBeVisible();
  await expect(meRow).toContainText("+20");

  // Неверная сумма: суммируем все элементы → WA на тесте 1, diff 6 vs 10.
  await page.goto("/tasks/20");
  const wa = `<?php\ndeclare(strict_types=1);\nfunction sumEven(array $nums): int { return array_sum($nums); }`;
  await setEditor(page, wa);
  const verdict = await submitAndWait(page);
  expect(verdict).toContain("Неверный ответ");
  await expect(page.locator(".tests-table")).toContainText("FAIL");
  await expect(page.locator(".diff-got")).toContainText("10");
  await expect(page.locator(".diff-expected")).toContainText("6");
});

test("подсказка: покупка −5, текст, повтор бесплатно, рейтинг в минусе", async ({ page }) => {
  const { nick } = await registerViaUi(page);
  await page.goto("/tasks/1");
  const hintButton = page.locator(".hint-item .btn").first();
  await expect(hintButton).toContainText("−5");
  await hintButton.click();
  await expect(page.locator(".hint-confirm")).toBeVisible();
  await page.getByRole("button", { name: "Да, показать" }).click();
  await expect(page.locator(".hint-text").first()).toBeVisible();
  await expect(hintButton).toContainText("открыта");
  // Повторное открытие бесплатно.
  await hintButton.click();
  await expect(page.locator(".hint-text").first()).toBeVisible();
  await page.goto("/rating");
  const me = page.locator("tr.me-row");
  await expect(me).toContainText("-5");
  expect(nick.length).toBeGreaterThan(0);
});

test("черновик: reload восстанавливает, сброс через confirm возвращает шаблон", async ({ page }) => {
  await registerViaUi(page);
  await page.goto("/tasks/20");
  const draft = "<?php\n// e2e черновик\nfunction sumEven(array $nums): int { return 0; }";
  await setEditor(page, draft);
  await expect(page.locator(".editor-head")).toContainText("Сохранение", { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(1300); // PUT debounce 1 s
  await page.reload();
  await expect(page.locator(".editor-head")).toContainText("Черновик восстановлен");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Сброс" }).click();
  await expect(page.locator(".editor-head")).not.toContainText("Черновик восстановлен");
});

test("CE и TLE через UI: баннер и таблица тестов", async ({ page }) => {
  await registerViaUi(page);
  await page.goto("/tasks/20");
  await setEditor(page, "<?php\nfunction sumEven(array $nums): int { return $a; }");
  let verdict = await submitAndWait(page);
  expect(verdict).toMatch(/ошибка синтаксиса|выполнения/i);
  await expect(page.locator(".tests-table")).toContainText("FAIL");

  await page.goto("/tasks/20");
  await setEditor(page, "<?php\nwhile (true) {}");
  verdict = await submitAndWait(page);
  expect(verdict).toContain("Превышен лимит времени");
});

test("теория: /learn/M4 запуск примера → stdout → CTA в каталог", async ({ page }) => {
  await page.goto("/learn/M4");
  await expect(page.getByText("Индексированные массивы")).toBeVisible();
  await page.getByRole("button", { name: "Запустить" }).click();
  await expect(page.locator(".sandbox-output")).toContainText("3 20", { timeout: 15_000 });
  const cta = page.getByRole("link", { name: "К задачам модуля" });
  await expect(cta).toHaveAttribute("href", "/tasks?module=M4");
  await cta.click();
  await expect(page).toHaveURL(/module=M4/);
});
