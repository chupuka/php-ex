import { chromium, type Page } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const SCREENS = ["/", "/track", "/tasks", "/tasks/20", "/learn/M4", "/rating", "/u/seed", "/auth/login", "/auth/register"];
const failures: string[] = [];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page: Page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    for (const route of SCREENS) {
      await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(300);
      await page.evaluate(axeSource);
      const result = await page.evaluate(async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const axe = (window as any).axe;
        return axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
        }) as Promise<{ violations: Array<{ id: string; impact: string; nodes: unknown[]; help: string }> }>;
      });
      const serious = result.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
      const info = serious.map((v) => `${v.id}(${v.nodes.length})`).join(", ");
      console.log(`${serious.length === 0 ? "PASS" : "FAIL"}  axe ${route}${info ? ` — ${info}` : ""}`);
      if (serious.length) failures.push(`${route}: ${info}`);
    }
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error(`\n${failures.length} screen(s) with serious/critical violations`);
    process.exitCode = 1;
  } else {
    console.log("\nAxe audit passed (0 critical/serious on 9 screens)");
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
