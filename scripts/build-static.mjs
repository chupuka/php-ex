/**
 * GitHub Pages сборка: Next.js `output: "export"` не поддерживает route handlers.
 * На время сборки убираем `app/api` из app-дерева (иначе next build падает на
 * первом же `route.ts`), затем обязательно восстанавливаем его в finally.
 *
 * API в static-версии заменяется клиентским fallback-слоем (lib/offline.ts),
 * который читает локальный снимок и имитирует проверку кода.
 */
import { spawnSync } from "node:child_process";
import { rename, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const appApi = path.join(root, "apps/web/app/api");
const backup = path.join(root, "apps/web/.api-backup");

async function exists(target) {
  try {
    await readdir(target);
    return true;
  } catch {
    return false;
  }
}

let moved = false;
try {
  if (await exists(backup)) {
    // Остаток от прерванной сборки: восстановить API, чтобы не потерять роуты.
    if (!(await exists(appApi))) await rename(backup, appApi);
    else await rm(backup, { recursive: true, force: true });
  }
  if (await exists(appApi)) {
    await mkdir(path.dirname(backup), { recursive: true });
    await rename(appApi, backup);
    moved = true;
  }
  const result = spawnSync("npm", ["run", "build", "-w", "@php-ex/web"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, NEXT_PUBLIC_STATIC_EXPORT: "1", NEXT_PUBLIC_STATIC_DEMO: "1" },
  });
  if (result.status === 0) {
    // GitHub Pages по умолчанию прогоняет сайт через Jekyll, который прячет
    // каталоги, начинающиеся с подчёркивания (в т.ч. _next).
    await writeFile(path.join(root, "apps/web/out/.nojekyll"), "");
  }
  if (result.status !== 0) process.exitCode = result.status ?? 1;
} finally {
  if (moved) {
    await rename(backup, appApi);
  }
}
