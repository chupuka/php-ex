/**
 * Лёгкий индекс каталога для главной / рейтинга / command palette.
 * Полный снимок (322 КБ, с теорией и тестами) не должен грузиться на /
 * и /rating — здесь только поля, реально используемые этими роутами.
 * Запуск: node scripts/build-catalog-index.mjs
 */
import { readFile, writeFile } from "node:fs/promises";

const dir = new URL("../apps/web/app/static/", import.meta.url);
const source = new URL("catalog.generated.json", dir);
const target = new URL("catalog-index.generated.json", dir);

const full = JSON.parse(await readFile(source, "utf8"));
const index = {
  generatedAt: full.generatedAt,
  version: full.version,
  tasks: full.tasks.map(({ id, title, module, difficulty, description, startedCount, solvedCount }) => ({
    id, title, module, difficulty, description, startedCount, solvedCount,
  })),
  modules: full.modules.map(({ slug, title }) => ({ slug, title })),
  leaders: full.leaders.map(({ nick, rating, solved }) => ({ nick, rating, solved })),
};

await writeFile(target, `${JSON.stringify(index, null, 2)}\n`, "utf8");
console.log(`Catalog index: ${index.tasks.length} tasks, ${index.leaders.length} leaders → ${target.pathname}`);

