import { test, expect, type Page } from "@playwright/test";

/** Главная (`.home-tui`): гостевой контент, визуальный контракт и мобильная раскладка. */

async function gotoLanding(page: Page) {
  await page.goto("/");
  await expect(page.locator(".home-tui__hero")).toBeVisible();
}

test("гость: hero, 8 строк, 8 модулей, реальные лидеры и ссылки; дубль цифр убран", async ({ page }) => {
  await gotoLanding(page);

  await expect(page.locator(".home-tui__hero")).toBeVisible();

  const cta = page.getByRole("link", { name: /Начать с 1-й задачи/ });
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute("href", "/tasks/1");

  // Нижняя сетка: слева таблица + модули, справа прогресс + лидеры.
  const content = page.locator(".home-tui__content");
  await expect(content).toBeVisible();
  await expect(content.locator(".home-tui__main .home-tui__tasks")).toBeVisible();
  await expect(content.locator(".home-tui__sidebar")).toBeVisible();

  await expect(page.locator(".home-tui__table tbody tr")).toHaveCount(8);
  await expect(page.locator(".home-tui__modulecard")).toHaveCount(8);

  // Человеческие названия тем вместо сухих M0–M7.
  await expect(page.locator(".home-tui__modulecard").first()).toContainText("Первый скрипт");
  await expect(page.locator(".home-tui__modulecard").last()).toContainText("Данные: JSON, CSV, PDO");

  // Мини-топ показывает реальные ники из БД, не прочерки.
  const leaders = page.locator(".home-tui__leaderlist li");
  const leaderCount = await leaders.count();
  expect(leaderCount).toBeGreaterThan(0);
  expect(leaderCount).toBeLessThanOrEqual(5);
  const firstNick = (await leaders.first().locator(".home-tui__leadernick").innerText()).trim();
  expect(firstNick.length).toBeGreaterThan(0);
  expect(firstNick).not.toBe("—");
  await expect(leaders.first().locator(".home-tui__leadernick")).toHaveAttribute("href", new RegExp(`/u/${firstNick}`));

  // Прогресс гостя и кнопка входа с сохранением прогресса.
  await expect(page.locator(".home-tui__progress")).toBeVisible();
  const loginCta = page.getByRole("link", { name: /Войти и сохранить прогресс/ });
  await expect(loginCta).toHaveAttribute("href", "/auth/login");

  // Ссылки.
  await expect(page.getByRole("link", { name: /Карта модулей/ })).toHaveAttribute("href", "/track");
  await expect(page.getByRole("link", { name: /Весь рейтинг/ }).first()).toHaveAttribute("href", "/rating");

  // Удалённые блоки не должны вернуться в разметку.
  await expect(page.getByText("Проверка", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Как это работает")).toHaveCount(0);

  // Дублирующая плашка цифр 100/600/8/2с внизу убрана (осталась только в шапке).
  await expect(page.locator(".home-tui__statgrid")).toHaveCount(0);
  await expect(page.locator(".home-tui__stats")).toHaveCount(0);
  await expect(page.locator(".home-tui__status")).toContainText("100");
  await expect(page.locator(".home-tui__status")).toContainText("600");

  // Таблица — доступный скроллящийся регион с именем и фокусом с клавиатуры.
  const wrap = page.locator(".home-tui__table-wrap");
  await expect(wrap).toHaveAttribute("role", "region");
  await expect(wrap).toHaveAttribute("tabindex", "0");
  await expect(wrap).toHaveAttribute("aria-label", "Первые задачи курса");
  await expect(page.getByRole("region", { name: "Первые задачи курса" })).toBeVisible();
});

test("визуальный контракт: графит, сетка 2/3 + 1/3, скругление hero, янтарная primary, focus 2px", async ({ page }) => {
  await gotoLanding(page);

  const contract = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>(".home-tui");
    const hero = document.querySelector<HTMLElement>(".home-tui__hero");
    const panel = document.querySelector<HTMLElement>(".home-tui__progress");
    const primary = document.querySelector<HTMLElement>(".home-tui__btn--primary");
    const content = document.querySelector<HTMLElement>(".home-tui__content");
    if (!root || !hero || !panel || !primary || !content) {
      return { missing: true };
    }
    const cols = getComputedStyle(content).gridTemplateColumns.split(" ").map(parseFloat);
    return {
      missing: false,
      rootBg: getComputedStyle(root).backgroundColor,
      panelBg: getComputedStyle(panel).backgroundColor,
      heroRadius: parseFloat(getComputedStyle(hero).borderTopLeftRadius),
      primaryBg: getComputedStyle(primary).backgroundColor,
      primaryColor: getComputedStyle(primary).color,
      outlineWidth: getComputedStyle(primary).outlineWidth,
      leftCol: cols[0] ?? 0,
      rightCol: cols[1] ?? 0,
    };
  });

  expect(contract.missing).toBe(false);
  if (contract.missing) return;

  // rgb()/hex-эквиваленты #101012 и #17171A (допускаем оба варианта).
  const isGraphite = (value: string) =>
    ["rgb(16, 16, 18)", "rgb(23, 23, 26)", "rgb(30, 30, 34)", "rgb(38, 38, 43)"].includes(value);
  expect(isGraphite(contract.rootBg)).toBe(true);
  expect(isGraphite(contract.panelBg)).toBe(true);

  expect(contract.heroRadius).toBeGreaterThanOrEqual(12);
  expect(contract.heroRadius).toBeLessThanOrEqual(16);

  // Две колонки: левая примерно вдвое шире правой.
  expect(contract.leftCol).toBeGreaterThan(contract.rightCol);
  expect(contract.leftCol / contract.rightCol).toBeGreaterThan(1.6);
  expect(contract.leftCol / contract.rightCol).toBeLessThan(2.5);

  expect(contract.primaryBg).toBe("rgb(255, 166, 61)");
  expect(contract.primaryColor).toBe("rgb(28, 18, 4)");

  // Псевдо-класс :focus-visible проверяем через реальный фокус с клавиатуры.
  const primary = page.locator(".home-tui__hero .home-tui__btn--primary");
  await primary.focus();
  const outlineWidth = await primary.evaluate((el) => getComputedStyle(el).outlineWidth);
  expect(outlineWidth).toBe("2px");
});

test("мобильный 390×844: нет горизонтального скролла, порядок hero → таблица → модули → прогресс", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await gotoLanding(page);

    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    );
    expect(noOverflow).toBe(true);

    const hero = page.locator(".home-tui__hero");
    const table = page.locator(".home-tui__table-wrap");
    const modules = page.locator(".home-tui__modulegrid");
    const sidebar = page.locator(".home-tui__sidebar");
    await expect(hero).toBeVisible();
    await expect(table).toBeVisible();
    await expect(modules).toBeVisible();
    await expect(sidebar).toBeVisible();

    const [heroBox, tableBox, moduleBox, sidebarBox] = await Promise.all([
      hero.boundingBox(),
      table.boundingBox(),
      modules.boundingBox(),
      sidebar.boundingBox(),
    ]);
    expect(heroBox).not.toBeNull();
    expect(tableBox).not.toBeNull();
    expect(moduleBox).not.toBeNull();
    expect(sidebarBox).not.toBeNull();
    expect(heroBox!.y).toBeLessThan(tableBox!.y);
    expect(tableBox!.y).toBeLessThan(moduleBox!.y);
    expect(moduleBox!.y).toBeLessThan(sidebarBox!.y);

    // На мобильном модули — 2 колонки.
    const moduleCols = await page.locator(".home-tui__modulegrid").evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    );
    expect(moduleCols).toBe(2);

    const cta = page.getByRole("link", { name: /Начать с 1-й задачи/ });
    const ctaBox = await cta.boundingBox();
    expect(ctaBox).not.toBeNull();
    expect(ctaBox!.height).toBeGreaterThanOrEqual(44);
  } finally {
    await context.close();
  }
});
