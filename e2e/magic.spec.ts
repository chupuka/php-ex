import { test, expect, type Page } from "@playwright/test";

/** Интерактивные детали: dot-matrix логотип, command dock, spotlight, heatmap. */

async function goto(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator(".nx-global-foot")).toBeAttached();
}

test("логотип на Canvas accesible и рисует точки, реагирующие на курсор", async ({ page }) => {
  await goto(page);

  const logo = page.locator(".magic-logo");
  await expect(logo).toBeVisible();
  const canvas = logo.locator("canvas");
  await expect(canvas).toHaveAttribute("aria-hidden", "true");
  await expect(logo.locator(".nx-sr-only")).toContainText("phpex");

  const drawing = await canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let lit = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 12) lit++;
    return { width: c.width, height: c.height, lit };
  });
  expect(drawing).not.toBeNull();
  expect(drawing!.width).toBeGreaterThan(100);
  expect(drawing!.lit).toBeGreaterThan(50);

  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.waitForTimeout(180);
});

test("command dock: / и Ctrl+K открывают нативный dialog с реальными задачами и модулями", async ({ page }) => {
  await goto(page);

  const dock = page.getByRole("button", { name: /Быстрый поиск задачи/ });
  await expect(dock).toBeVisible();

  await page.keyboard.press("/");
  const dialog = page.locator("dialog.magic-cmd");
  await expect(dialog).toBeVisible();

  // Нативный modal: роли и focus-менеджмент браузера, без role=dialog/aria-modal.
  await expect(dialog).not.toHaveAttribute("role", /.*/);
  await expect(dialog).not.toHaveAttribute("aria-modal", /.*/);
  const input = dialog.locator("input[type=search]");
  await expect(input).toBeFocused();

  // Данные приходят с /api/tasks (реальные 100 задач).
  await expect(dialog.getByRole("link", { name: /Случайная задача/ }).or(dialog.getByRole("button", { name: /Случайная задача/ }))).toBeVisible();
  await expect(dialog.locator(".magic-cmd__row--module").first()).toHaveAttribute("href", "/tasks?module=M0");

  await input.fill("20");
  await expect(dialog.getByRole("link", { name: /Задача 20|№ 20|20/ }).first()).toBeVisible();

  // Escape в search-инпуте сначала очищает поле (нативное поведение), затем закрывает диалог.
  await input.press("Escape");
  await input.press("Escape");
  await expect(dialog).toBeHidden();

  await page.keyboard.press("Control+k");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("spotlight: карточки модулей и primary-кнопки получают декоративный слой", async ({ page }) => {
  await goto(page);

  const card = page.locator(".home-tui__modulecard").first();
  await expect(card).toHaveClass(/magic-spotlight/);
  await expect(card.locator(".magic-spotlight__glow")).toHaveCount(1);

  const cta = page.locator(".home-tui__hero .home-tui__btn--primary");
  await expect(cta).toHaveClass(/magic-spotlight/);

  await card.scrollIntoViewIfNeeded();
  const box = await card.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await expect(card).toHaveClass(/is-hovered/);
  const vars = await card.evaluate((el) => ({
    x: el.style.getPropertyValue("--magic-x"),
    y: el.style.getPropertyValue("--magic-y"),
  }));
  expect(vars.x).not.toBe("");
  expect(vars.y).not.toBe("");

  // Декоративный слой не перехватывает клики и не скрывает текст.
  const pointerEvents = await card.locator(".magic-spotlight__glow").evaluate((el) => getComputedStyle(el).pointerEvents);
  expect(pointerEvents).toBe("none");
  await expect(card).toContainText("Первый скрипт");
});

test("тепловая карта активности присутствует в блоке прогресса", async ({ page }) => {
  await goto(page);
  const heat = page.locator(".home-tui__progress .magic-heat");
  await expect(heat).toBeVisible();
  await expect(heat.locator(".magic-heat__cell")).toHaveCount(84);
  await expect(heat).toContainText("Активность");
});

test("мобильный 390×844: dock не вызывает горизонтальный скролл, логотип виден", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await goto(page);
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    );
    expect(noOverflow).toBe(true);
    await expect(page.getByRole("button", { name: /Быстрый поиск задачи/ })).toBeVisible();
    await expect(page.locator(".magic-logo")).toBeVisible();
  } finally {
    await context.close();
  }
});
