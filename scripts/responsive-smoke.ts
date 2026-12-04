import { chromium, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const WIDTHS = [320, 375, 620, 900, 1080, 1440];
const SCREENS = ["/", "/track", "/tasks", "/tasks/20", "/learn/M4", "/rating", "/u/seed", "/auth/login"];
const SHOT_DIR = path.resolve(process.cwd(), "../screenshots");

const failures: string[] = [];
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

async function auditPage(page: Page, route: string, width: number) {
  await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
  // При reduced-motion 0.01мс CSS-переходы ещё могут быть в playState "running"
  // сразу после загрузки — даём им завершиться перед проверкой getAnimations().
  await page.waitForTimeout(600);

  const report = await page.evaluate(() => {
    const docWidth = document.documentElement.scrollWidth;
    const clientWidth = document.documentElement.clientWidth;
    const badTargets: string[] = [];
    for (const el of document.querySelectorAll("button, select, input, summary, [tabindex='0'], nav a, .btn")) {
      const rect = (el as HTMLElement).getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.width < 24 || rect.height < 24) {
        badTargets.push(`${(el as HTMLElement).tagName}.${(el as HTMLElement).className?.toString().slice(0, 24)}`);
      }
    }
    const animations = (document.getAnimations?.() ?? []).filter((a) => a.playState === "running").length;
    const mains = document.querySelectorAll("main").length;
    const navs = document.querySelectorAll("nav[aria-label]").length;
    const asides = document.querySelectorAll("aside[aria-label]").length;
    return { docWidth, clientWidth, badTargets: badTargets.slice(0, 6), animations, mains, navs, asides };
  });

  check(`нет горизонтального скролла ${route} @${width}`, report.docWidth <= report.clientWidth + 1,
    `scrollWidth=${report.docWidth} clientWidth=${report.clientWidth}`);
  check(`тач-цели ≥24px ${route} @${width}`, report.badTargets.length === 0, report.badTargets.join(","));
  check(`0 активных анимаций ${route} @${width}`, report.animations === 0, `${report.animations}`);
  check(`один main ${route} @${width}`, report.mains === 1, `${report.mains}`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  try {
    // Основная матрица: ширины × экраны.
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of SCREENS) {
        await auditPage(page, route, width);
      }
    }

    // Мобильный сценарий 375×667 (Nx UI: редактор виден, кнопка «Отправить решение» ниже, таблица локально).
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`${BASE}/tasks/20`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    const mobile = await page.evaluate(() => {
      const editor = document.querySelector(".nx-editor");
      const actions = document.querySelector(".nx-editor-actions");
      const scroll = document.querySelector(".nx-tests-table")?.closest(".nx-table-scroll");
      const heading = document.querySelector(".nx-task-heading");
      return {
        editorVisible: !!editor && getComputedStyle(editor).display !== "none" && editor.getBoundingClientRect().height > 0,
        actionsVisible: !!actions && getComputedStyle(actions).display !== "none" && actions.getBoundingClientRect().height > 0,
        actionsBottom: actions ? Math.round(actions.getBoundingClientRect().bottom) : 0,
        viewportHeight: window.innerHeight,
        testScrollOverflow: scroll ? getComputedStyle(scroll).overflowX : "",
        conditionBeforeEditor: Boolean(
          heading && document.querySelector(".nx-editor") &&
          (heading.compareDocumentPosition(document.querySelector(".nx-editor")!) & 4) !== 0
        ),
      };
    });
    check("мобильный редактор виден", mobile.editorVisible, "");
    check("панель «Отправить решение» в верхней части", mobile.actionsVisible, "");
    check("«Отправить» в видимой области", mobile.actionsBottom <= mobile.viewportHeight + 1, `${mobile.actionsBottom} / ${mobile.viewportHeight}`);
    check("условие выше редактора", mobile.conditionBeforeEditor, "");
    check("таблица тестов скроллится локально", mobile.testScrollOverflow === "auto", mobile.testScrollOverflow);

    // Фильтры каталога на 620 (Nx: nx-search + nx-filters на месте — legacy details/summary ушёл).
    await page.setViewportSize({ width: 620, height: 900 });
    await page.goto(`${BASE}/tasks`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);
    const drawer = await page.evaluate(() => ({
      searchVisible: !!document.querySelector(".nx-search") && getComputedStyle(document.querySelector(".nx-search")!).display !== "none",
      filtersVisible: !!document.querySelector(".nx-filters") && getComputedStyle(document.querySelector(".nx-filters")!).display !== "none",
    }));
    check("фильтры каталога — nx-search + nx-filters на 620", drawer.searchVisible && drawer.filtersVisible, JSON.stringify(drawer));

    // Фокус-видимость skip-link.
    await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      return { tag: el?.tagName, text: el?.textContent?.trim().slice(0, 30), outline: el ? getComputedStyle(el).outlineWidth : "" };
    });
    check("видимый skip-link после первого Tab", focus.tag === "A" && focus.text === "Перейти к содержимому", JSON.stringify(focus));

    // Зум 200%: имитируем удвоение CSS-пикселей через zoom на 720px вьюпорта.
    await page.setViewportSize({ width: 720, height: 900 });
    await page.goto(`${BASE}/tasks/20`, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => { document.documentElement.style.zoom = "2"; });
    await page.waitForTimeout(250);
    const zoom = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      clipped: Array.from(document.querySelectorAll("button, a, input, select, .nx-btn")).filter((el) => {
        const node = el as HTMLElement;
        // Намеренно вынесенный за экран off-canvas drawer (мобильный маршрут) не считаем обрезанным.
        if (node.closest(".nx-sidebar")) return false;
        const r = node.getBoundingClientRect();
        if (r.width > 0 && (r.right > window.innerWidth + 2 || r.left < -2)) return true;
        return false;
      }).length,
    }));
    check("зум 200%: нет горизонтального скролла", zoom.scrollWidth <= zoom.clientWidth + 1, `${zoom.scrollWidth}/${zoom.clientWidth}`);
    check("зум 200%: интерактивные элементы не обрезаны", zoom.clipped === 0, `${zoom.clipped}`);
    await page.evaluate(() => { document.documentElement.style.zoom = ""; });

    // Скриншоты (headless Playwright).
    if (!fs.existsSync(SHOT_DIR)) fs.mkdirSync(SHOT_DIR, { recursive: true });
    const shots: Array<[string, number, number, string]> = [
      ["/tasks/20", 375, 667, "t13-task-mobile.jpeg"],
      ["/tasks", 620, 900, "t13-catalog-drawer.jpeg"],
      ["/track", 320, 900, "t13-track-320.jpeg"],
    ];
    for (const [route, width, height, name] of shots) {
      await page.setViewportSize({ width, height });
      await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(SHOT_DIR, name), type: "jpeg", quality: 80, fullPage: false });
      console.log(`SHOT  ${name}`);
    }
  } finally {
    await browser.close();
  }

  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nResponsive/a11y smoke passed");
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
