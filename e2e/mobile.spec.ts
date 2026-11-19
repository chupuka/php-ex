import { test, expect } from "@playwright/test";

test("мобильный 375×667: решить задачу 20, кнопка «Проверить» доступна", async ({ page }) => {
  await page.goto("/tasks/20");
  await expect(page.locator(".task-statement")).toBeVisible();
  const editor = page.locator(".editor-body");
  await expect(editor).toBeVisible();
  expect(await editor.evaluate((el) => Math.round(el.getBoundingClientRect().height))).toBe(260);

  const checkButton = page.getByRole("button", { name: /Проверить/ });
  await expect(checkButton).toBeVisible();
  const box = await checkButton.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(667 + 2);
  expect(box!.height).toBeGreaterThanOrEqual(44);

  // Таблица тестов скроллится локально, не растягивая страницу.
  const scroll = page.locator(".tests-table").locator("xpath=ancestor::div[contains(@class,'table-scroll')]").first();
  expect(await scroll.evaluate((el) => getComputedStyle(el).overflowX)).toBe("auto");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBeTruthy();
});
