import { test, expect, type Page, type Route } from "@playwright/test";

/**
 * Каталог с мокнутым статическим справочником: ни PostgreSQL, ни judge не нужны.
 * Селекторы стабильные: nx-* классы и aria-label контролов.
 */

interface TaskItem {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  description: string;
  solved_percent: number;
  status: "new" | "in_progress" | "solved";
}

interface TasksPayload {
  tasks: TaskItem[];
  total: number;
}

function item(
  id: number,
  title: string,
  module = "M1",
  difficulty = 1,
  status: TaskItem["status"] = "new",
): TaskItem {
  return { id, title, module, difficulty, description: `Описание: ${title}`, solved_percent: 42, status };
}

function payload(items: TaskItem[]): TasksPayload {
  return { tasks: items, total: items.length };
}

/** Мок статического справочника + лёгкого прогресса.Возвращает запрошенные URL. */
async function installCatalogMock(
  page: Page,
  resolver: (url: URL, index: number) => TasksPayload | { status: number } | Promise<TasksPayload | { status: number }>,
  statuses: Record<number, string> = {},
): Promise<string[]> {
  const urls: string[] = [];
  let index = 0;

  await page.route("**/api/tasks/static*", async (route: Route) => {
    const url = new URL(route.request().url());
    urls.push(url.toString());
    const result = await resolver(url, index++);
    if ("status" in result && result.status !== 200) {
      await route.fulfill({ status: result.status, contentType: "application/json", body: "{}" });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(result) });
  });
  await page.route("**/api/me/progress*", async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ tasks: statuses, theory: {}, anonymous: Object.keys(statuses).length === 0 }),
    });
  });
  return urls;
}

test("каталог: сортировка difficulty в URL, порядок без перезагрузки", async ({ page }) => {
  await installCatalogMock(page, () => payload([item(1, "Alpha"), item(2, "Beta")]));
  await page.goto("/tasks");
  await expect(page.locator(".nx-table tbody tr")).toHaveCount(2);

  await page.evaluate(() => {
    (window as unknown as { __catalogAlive?: boolean }).__catalogAlive = true;
  });

  await page.locator('button[aria-label="Переключить порядок"]').click();
  await expect(page).toHaveURL(/sort=difficulty/);
  await expect(page.locator(".nx-table tbody tr")).toHaveCount(2);
  expect(await page.evaluate(() => (window as unknown as { __catalogAlive?: boolean }).__catalogAlive)).toBe(true);
});

test("прямой URL ?view=list&sort=difficulty сортирует список сразу после загрузки", async ({ page }) => {
  // В демо/статическом режиме справочник берётся из локального снимка
  // (без запроса к API), поэтому проверяем реальный порядок строк.
  await page.goto("/tasks?view=list&sort=difficulty");
  const rows = page.locator(".nx-table tbody tr");
  await expect(rows.first()).toBeVisible();

  const levels = await rows.evaluateAll((trs) =>
    trs.map((tr) =>
      Number(
        (tr.querySelector('[aria-label^="Сложность"]')?.getAttribute("aria-label") ?? "").match(/\d+/)?.[0] ?? 0,
      ),
    ),
  );
  expect(levels.length).toBeGreaterThan(10);
  expect(levels).toEqual([...levels].sort((a, b) => a - b));

  await page.goto("/tasks?view=list&sort=difficulty&order=desc");
  const descLevels = await rows.evaluateAll((trs) =>
    trs.map((tr) =>
      Number(
        (tr.querySelector('[aria-label^="Сложность"]')?.getAttribute("aria-label") ?? "").match(/\d+/)?.[0] ?? 0,
      ),
    ),
  );
  expect(descLevels).toEqual([...descLevels].sort((a, b) => b - a));
});

test("серверные параметры сохраняются в URL, статус из лёгкого прогресса", async ({ page }) => {
  await installCatalogMock(
    page,
    () => payload([item(1, "Alpha", "M2", 3)]),
    { 1: "solved" },
  );

  await page.goto("/tasks?module=M2&difficulty=3&status=solved");
  await expect(page.locator(".nx-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".nx-table tbody")).toContainText("Alpha");
  await expect(page.locator(".nx-status-solved")).toHaveCount(1);

  await page.locator('select[aria-label="Статус"]').selectOption("new");
  await expect(page).toHaveURL(/module=M2/);
  await expect(page).toHaveURL(/difficulty=3/);
  await expect(page).toHaveURL(/status=new/);
  await expect(page.locator(".nx-empty")).toBeVisible();
});

test("q фильтрует строки локально и не вызывает новый запрос к справочнику", async ({ page }) => {
  const urls = await installCatalogMock(page, () =>
    payload([item(1, "Alpha parser"), item(2, "Beta array"), item(3, "Gamma loop")]),
  );

  await page.goto("/tasks");
  const rows = page.locator(".nx-table tbody tr");
  await expect(rows).toHaveCount(3);
  const before = urls.length;

  await page.locator(".nx-search input").fill("beta");
  await expect(page).toHaveURL(/q=beta/);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Beta array");
  await expect(rows.first()).toContainText("Описание: Beta array");

  await page.waitForTimeout(300);
  expect(urls.length).toBe(before);
});

test("быстрая смена фильтров не вызывает запросы к БД и сохраняет последний фильтр", async ({ page }) => {
  const urls = await installCatalogMock(page, () =>
    payload([item(1, "Alpha", "M1"), item(2, "Beta", "M2"), item(3, "Gamma", "M3")]),
  );

  await page.goto("/tasks");
  const rows = page.locator(".nx-table tbody tr");
  await expect(rows).toHaveCount(3);

  const moduleSelect = page.locator('select[aria-label="Модуль"]');
  await moduleSelect.selectOption("M1");
  await expect(rows).toHaveCount(1);
  await expect(page.locator(".nx-table tbody")).toContainText("Alpha");

  await moduleSelect.selectOption("M2");
  await expect(rows).toHaveCount(1);
  await expect(page.locator(".nx-table tbody")).toContainText("Beta");

  await moduleSelect.selectOption("M3");
  await expect(page).toHaveURL(/module=M3/);
  await expect(rows).toHaveCount(1);
  await expect(page.locator(".nx-table tbody")).toContainText("Gamma");

  const settled = urls.length;
  await page.waitForTimeout(300);
  expect(urls.length).toBe(settled); // справочник один раз и в кэше
});

test("ошибка загрузки: .nx-empty → Повторить → строки отображаются", async ({ page }) => {
  let fail = true;
  await installCatalogMock(page, () => {
    if (fail) return { status: 500 };
    return payload([item(1, "Alpha"), item(2, "Beta")]);
  });

  await page.goto("/tasks");
  const empty = page.locator(".nx-empty");
  await expect(empty).toBeVisible();
  await expect(empty).toContainText(/Не удалось загрузить/i);
  const retry = empty.locator("button");
  await expect(retry).toContainText("Повторить");

  fail = false;
  await retry.click();
  await expect(page.locator(".nx-table tbody tr")).toHaveCount(2);
  await expect(page.locator(".nx-empty")).toHaveCount(0);
});
