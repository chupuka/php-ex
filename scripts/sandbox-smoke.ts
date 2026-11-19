import { config } from "dotenv";

config({ path: ".env" });

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const failures: string[] = [];

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

async function run(code: string) {
  const response = await fetch(`${base}/api/sandbox`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  return (await response.json()) as { stdout: string; stderr: string; ms: number; error?: string };
}

async function main() {
  const ok = await run('<?php\ndeclare(strict_types=1);\necho "песочница";');
  check("обычный запуск", !ok.error && ok.stdout.includes("песочница"), `${ok.stdout.slice(0, 40)} / ${ok.error ?? "—"}`);

  const ce = await run('<?php\ndeclare(strict_types=1);\nif (true) { echo 1;');
  check("CE по синтаксису", ce.error === "CE", `${ce.error}: ${ce.stderr.slice(0, 100)}`);

  const tle = await run('<?php\ndeclare(strict_types=1);\nwhile (true) {}');
  check("TLE на бесконечном цикле", tle.error === "TLE", `${tle.error}: ${tle.ms} мс`);

  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("\nSandbox smoke passed (3/3)");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
