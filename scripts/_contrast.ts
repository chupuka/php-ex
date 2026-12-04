import { chromium } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  for (const route of ["/track", "/learn/M4", "/rating", "/u/seed"]) {
    await p.goto(`http://localhost:3000${route}`, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(600);
    await p.evaluate(axeSource);
    const res = await p.evaluate(async () => {
      const r = await (window as any).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
      const c = r.violations.find((v: any) => v.id === "color-contrast");
      return c ? c.nodes.slice(0, 15).map((n: any) => ({ target: n.target, fg: n.any?.[0]?.data?.fgColor, bg: n.any?.[0]?.data?.bgColor })) : [];
    });
    console.log("ROUTE", route, JSON.stringify(res));
  }
  await b.close();
}
void main();
