import { chromium, type Page } from "@playwright/test";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const failures: string[] = [];
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}
async function active(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    return {
      tag: el?.tagName,
      text: el?.textContent?.trim().slice(0, 40),
      outline: el ? getComputedStyle(el).outlineWidth : "",
      href: el?.getAttribute("href") ?? "",
    };
  });
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    // Skip-link — первый Tab на странице.
    await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    await page.keyboard.press("Tab");
    const first = await active(page);
    check("skip-link — первый фокус", first.text?.includes("Перейти к содержимому"), JSON.stringify(first));
    await page.keyboard.press("Enter");
    check("skip-link ведёт к main", await page.evaluate(() => location.hash === "#content"));

    // Регистрация (клавиатура): Tab по полям, Enter на submit.
    const stamp = `${Date.now()}`.slice(-7);
    await page.goto(`${BASE}/auth/register`, { waitUntil: "networkidle" });
    await page.locator("#nick").fill(`kb${stamp}`);
    await page.locator("#email").fill(`kb${stamp}@php-ex.local`);
    await page.locator("#password").fill("KeyboardPass123!");
    await page.locator('button[type="submit"]').focus();
    const submitFocus = await active(page);
    check("фокус на submit-кнопке формы, outline 2px", submitFocus.outline === "2px", JSON.stringify(submitFocus));
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => location.pathname === "/track", { timeout: 20000 });
    check("регистрация через клавиатуру → /track", page.url().endsWith("/track"));

    // Каталог → задача через Enter.
    await page.goto(`${BASE}/tasks`, { waitUntil: "domcontentloaded" });
    await page.locator(".nx-link").first().focus();
    check("фокус на ссылке задачи", (await active(page)).outline === "2px");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /\/tasks\/\d+/.test(location.pathname), { timeout: 20000 });
    check("каталог → задача через Enter", /\/tasks\/\d+/.test(page.url()));

    // Редактор: Monaco и Ctrl+M — выход из Tab-ловушки.
    await page.waitForSelector(".monaco-editor textarea, .fallback-input", { timeout: 20000 });
    const monaco = page.locator(".monaco-editor textarea");
    const editor = await monaco.count() ? monaco : page.locator(".fallback-input");
    await editor.focus();
    check("фокус внутри редактора", ["TEXTAREA"].includes((await active(page)).tag));
    const isMonaco = (await monaco.count()) > 0;
    if (isMonaco) {
      await page.keyboard.press("Control+m");
      await page.keyboard.press("Tab");
      check("Tab выходит из Monaco после Ctrl+M", (await active(page)).tag !== "TEXTAREA", JSON.stringify(await active(page)));
      await editor.focus();
    }
    await page.keyboard.press("Control+Enter");
    await page.waitForTimeout(800);
    const banner = await page.locator(".nx-verdict").textContent();
    check("вердикт после отправки с клавиатуры", Boolean(banner && banner.length > 10), banner?.slice(0, 60) ?? "");

    // Подсказка: фокус и Enter (Nx: nx-hint-trigger → nx-hint-confirm).
    const hint = page.locator(".nx-hint-trigger").first();
    if (await hint.count()) {
      await hint.focus();
      check("фокус на кнопке подсказки, outline 2px", (await active(page)).outline === "2px");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(250);
      check("подсказка открыта клавиатурой", await page.locator(".nx-hint-confirm").count() > 0);
    }

    // Рейтинг: фокусируемый scroll-контейнер таблицы (Nx: nx-table-scroll).
    await page.goto(`${BASE}/rating`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('.nx-table-scroll[role="region"][tabindex="0"]', { timeout: 15000 });
    const region = page.locator('.nx-table-scroll[role="region"][tabindex="0"]').first();
    await region.focus();
    check("фокус на scroll-контейнере таблицы", (await active(page)).outline === "2px");

    // Ходьба по табам: нет ловушки фокуса.
    await page.goto(`${BASE}/track`, { waitUntil: "domcontentloaded" });
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      seen.push(JSON.stringify(await active(page)));
    }
    check("фокус продвигается по странице", new Set(seen).size >= 8, `${new Set(seen).size} уникальных`);
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nKeyboard smoke passed (12/12)");
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
