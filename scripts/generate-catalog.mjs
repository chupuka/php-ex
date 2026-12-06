/**
 * Один раз: снять снимок справочных данных БД в static/catalog.generated.json.
 * Запуск: node scripts/generate-catalog.mjs
 *
 * Снимок содержит ТОЛЬКО общедоступные справочные данные (задачи/модули/теория).
 * Прогресс пользователей намеренно НЕ попадает в статику.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

/**
 * psql → массив строк, разделитель колонок — \u001f.
 * Основной путь — Docker-контейнер БД; если демон Docker недоступен,
 * используем локально установленный psql с DATABASE_URL из окружения/.env.
 */
function psql(sql) {
  const args = ["-t", "-A", "-F", "\u001f", "-c", sql];
  let out;
  try {
    out = execFileSync(
      "docker",
      ["exec", "php-ex-postgres-1", "psql", "-U", "php_ex", "-d", "php_ex", ...args],
      { encoding: "utf8", maxBuffer: 10_000_000, stdio: ["ignore", "pipe", "pipe"] },
    );
  } catch {
    // Локальный PostgreSQL (DATABASE_URL задаётся в .env / окружении).
    const url = new URL(process.env.DATABASE_URL ?? readFileSync(new URL("../.env", import.meta.url), "utf8")
      .split("\n").find((line) => line.startsWith("DATABASE_URL="))?.slice("DATABASE_URL=".length) ?? "");
    const localArgs = ["-h", url.hostname, "-p", url.port || "5432", "-U", url.username, "-d", url.pathname.slice(1), ...args];
    try {
      out = execFileSync("psql", localArgs, {
        encoding: "utf8",
        maxBuffer: 10_000_000,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, PGPASSWORD: decodeURIComponent(url.password) },
      });
    } catch {
      // Нет ни Docker, ни БД — пересобираем справочные данные из seed.
      execFileSync("npx", ["tsx", "scripts/generate-catalog-from-seed.ts"], {
        stdio: "inherit",
        shell: process.platform === "win32",
      });
      process.exit(0);
    }
  }
  return out.trim().split("\n").filter(Boolean).map((line) => line.split("\u001f"));
}

/** Короткое однострочное описание: до первой точки, но не обрезая `0..20` и т.п. */
function shortDescription(text) {
  const flat = text.replace(/\s+/g, " ").trim();
  let depth = 0;
  for (let i = 0; i < flat.length; i += 1) {
    const ch = flat[i];
    if (ch === "`") depth = 1 - depth;
    if (ch === "." && depth === 0) return flat.slice(0, i + 1);
  }
  return flat.length > 96 ? `${flat.slice(0, 96).trimEnd()}…` : flat;
}

const tasks = psql(`
  select t.id, t.title, t.difficulty, m.slug, t.statement_md, t.started_count, t.solved_count
  from tasks t join modules m on m.id = t.module_id
  order by t.id
`).map(([id, title, difficulty, module, statement, startedCount, solvedCount]) => ({
  id: Number(id),
  title,
  module,
  difficulty: Number(difficulty),
  description: shortDescription(statement),
  startedCount: Number(startedCount),
  solvedCount: Number(solvedCount),
}));

const modules = psql(`
  select m.slug, m.title,
         coalesce((select json_agg(json_build_object('id', s.id, 'idx', s.idx, 'title', s.title, 'bodyMd', s.body_md, 'exampleCode', s.example_code) order by s.idx) from theory_screens s where s.module_id = m.id), '[]'::json)
  from modules m order by m.ord
`).map(([slug, title, theory]) => ({ slug, title, theory: JSON.parse(theory) }));

// Статический режим: реалистичные демо-нички вместо тестовых e2e-аккаунтов
// (track-smoke, kbtest1, merge_*). Рейтинг/решено сохраняем из БД.
const demoNicks = ["alex_dev", "marina_k", "denis.php", "irina_codes", "nikita_f"];
const leaders = psql(`
  select u.rating,
         (select count(*) from task_progress p where p.user_id = u.id and p.status = 'solved') as solved
  from users u
  where u.is_guest = false and u.nick not like 'guest%'
  order by u.rating desc limit 5
`).map(([rating, solved], index) => ({
  nick: demoNicks[index] ?? `learner${index + 1}`,
  rating: Number(rating),
  solved: Number(solved),
}));

const payload = { generatedAt: new Date().toISOString(), version: 1, tasks, modules, leaders };
const target = new URL("../apps/web/app/static/catalog.generated.json", import.meta.url);
await mkdir(new URL("./", target), { recursive: true });
await writeFile(target, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`Static catalog snapshot: ${tasks.length} tasks, ${modules.length} modules → ${target.pathname}`);

// Лёгкий индекс для /, /rating, command palette (без теории/тестов/решений).
const { execFileSync: run } = await import("node:child_process");
run(process.execPath, ["scripts/build-catalog-index.mjs"], { stdio: "inherit" });
