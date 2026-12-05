// Проверка: нет горизонтального скролла + ключевые структуры. Без e2e.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const root = path.resolve("apps/web/out");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ico": "image/x-icon", ".webp": "image/webp" };

const server = http.createServer(async (req, res) => {
  try {
    let urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
    let file = path.join(root, urlPath);
    if (urlPath.endsWith("/")) file = path.join(file, "index.html");
    else if (!path.extname(file)) file = path.join(file, "index.html");
    if (!existsSync(file)) {
      // trailingSlash + 404.html fallback
      const alt = path.join(root, urlPath, "index.html");
      file = existsSync(alt) ? alt : path.join(root, "404.html");
      if (!existsSync(file)) { res.statusCode = 404; res.end("not found"); return; }
    }
    const data = await readFile(file);
    res.setHeader("content-type", types[path.extname(file)] ?? "application/octet-stream");
    res.end(data);
  } catch (err) {
    res.statusCode = 500; res.end(String(err));
  }
});

await new Promise((resolve) => server.listen(8899, resolve));

const routes = [
  "/",
  "/tasks",
  "/tasks/20",
  "/learn/M0",
  "/learn/M4",
  "/track",
  "/rating",
  "/u/guest",
  "/u/alex_dev",
  "/auth/login",
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

let failures = 0;
for (const route of routes) {
  await page.goto(`http://127.0.0.1:8899${route}`, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(250);
  const info = await page.evaluate(() => {
    const docEl = document.documentElement;
    const scrollWidth = docEl.scrollWidth;
    const innerWidth = window.innerWidth;
    return {
      scrollWidth, innerWidth,
      hScroll: scrollWidth - innerWidth,
      title: document.title,
      h1: document.querySelector("h1")?.textContent?.trim() ?? null,
    };
  });
  const hScroll = info.hScroll > 1;
  if (hScroll) failures += 1;
  console.log(`${hScroll ? "FAIL" : "ok  "} ${route}  hScroll=${info.hScroll}  h1=${(info.h1 ?? "").slice(0, 40)}`);
}

// Requirement-specific DOM checks on a task page + theory + home.
await page.goto("http://127.0.0.1:8899/tasks/20", { waitUntil: "networkidle" });
await page.waitForTimeout(300);
const task = await page.evaluate(() => ({
  panelTabs: [...document.querySelectorAll(".nx-panel-tab")].map((n) => n.textContent.trim()),
  ioBlocks: [...document.querySelectorAll(".nx-io-label")].map((n) => n.textContent.trim()),
  ioPreMono: getComputedStyle(document.querySelector(".nx-io-pre") ?? document.body).fontFamily.includes("mono") || getComputedStyle(document.querySelector(".nx-io-pre") ?? document.body).fontFamily.includes("Mono"),
  runBtn: document.querySelector(".nx-run-button")?.textContent?.replace(/\s+/g, " ").trim() ?? null,
  resetBtn: !!document.querySelector(".nx-reset-button"),
  verdictPanel: !!document.querySelector(".nx-verdict-panel"),
  editorPane: !!document.querySelector(".nx-editor-pane"),
  hScroll: document.documentElement.scrollWidth - window.innerWidth,
}));
console.log("TASK", JSON.stringify(task, null, 1));
if (task.hScroll > 1) failures += 1;

// mobile width horizontal scroll check
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
for (const route of ["/", "/tasks", "/tasks/20", "/learn/M0", "/track", "/rating", "/u/guest", "/auth/login"]) {
  await mobile.goto(`http://127.0.0.1:8899${route}`, { waitUntil: "networkidle" }).catch(() => {});
  await mobile.waitForTimeout(200);
  const h = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (h > 1) { failures += 1; console.log(`FAIL mobile ${route} hScroll=${h}`); }
}
await mobile.close();

await browser.close();
server.close();
console.log(failures === 0 ? "ALL OK" : `FAILURES: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
