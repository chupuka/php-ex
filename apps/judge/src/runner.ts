import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Writable, type Readable } from "node:stream";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import Docker from "dockerode";
import { compareValues } from "./compare";
import type { HarnessResult, VerdictCode } from "@php-ex/shared";

const execFileAsync = promisify(execFile);
const docker = new Docker();

export interface JudgeCase {
  code: string;
  entrypoint: string;
  tests: Array<{ n: number; input: unknown[]; expected: unknown; is_open: boolean }>;
  timeLimitMs?: number;
  memoryLimitMb?: number;
}

export interface JudgeTestResult {
  n: number;
  is_open: boolean;
  /** Только для открытых тестов. */
  input?: unknown[];
  /** Только для открытых тестов. */
  expected?: unknown;
  /** Только для открытых тестов. */
  got?: unknown;
  status: "OK" | "FAIL" | "skipped";
  ms: number;
}

/**
 * Скрытый тест не утекает ни judge→web, ни в `testResultsJson`:
 * оставляем только `n`, `is_open`, `status`, `ms`; убираем `input`/`expected`/`got`.
 * (Внутри judge `candidate.tests` по-прежнему содержит всё для сравнения `compareValues`.)
 */
function toPublicResult(result: JudgeTestResult): JudgeTestResult {
  if (result.is_open) return result;
  return { n: result.n, is_open: false, status: result.status, ms: result.ms };
}

export interface JudgeOutcome {
  verdict: VerdictCode;
  ms: number;
  message: string | null;
  tests: JudgeTestResult[];
}

const IMAGE = process.env.JUDGE_IMAGE ?? "php-ex-runner:8.6";
// Аудит-2 (P2): getenv — вернёт env контейнера (PATH и подобные), секретов нет.
const DISABLED = "exec,shell_exec,system,passthru,proc_open,popen,pcntl_exec,dl,putenv,getenv";

/**
 * Корни рабочих каталогов и их хост-представление (та же схема, что в
 * apps/web/lib/sandbox.ts — имена env выровнены между реализациями).
 * Nested Docker: sibling-контейнер создаётся через тот же daemon, bind-источник
 * интерпретируется НА ХОСТЕ, поэтому контейнерный путь (/tmp/...) там не существует
 * (sibling получал пустой /code → «Could not open input file: /code/solution.php»).
 * - локально (host Node): env не задан → os.tmpdir(), контейнерный путь = хост-путь;
 * - compose: WORKDIR-переменная = путь внутри общего bind-а, HOST-переменная = тот же
 *   каталог глазами хоста.
 * judge() пишет только solution.php → JUDGE_WORKDIR/JUDGE_HOST_WORKDIR;
 * runSandbox (теория) использует те же имена, что web: SANDBOX_TMP_DIR/SANDBOX_HOST_TMP_DIR.
 */
const WORKDIR_ROOT = process.env.JUDGE_WORKDIR?.trim() || os.tmpdir();
const HOST_WORKDIR_ROOT = process.env.JUDGE_HOST_WORKDIR?.trim() || WORKDIR_ROOT;
const SANDBOX_TMP_ROOT = process.env.SANDBOX_TMP_DIR?.trim() || os.tmpdir();
const SANDBOX_HOST_TMP_ROOT = process.env.SANDBOX_HOST_TMP_DIR?.trim() || SANDBOX_TMP_ROOT;

/** Bind-источник для sibling-контейнера: хост-корень + basename(workDir). */
function hostBindSource(hostRoot: string, workDir: string): string {
  return path.join(hostRoot, path.basename(workDir)).replace(/\\/g, "/");
}

function chunksCollector() {
  const chunks: Buffer[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      chunks.push(Buffer.from(chunk));
      callback();
    },
  });
  return { stream, text: () => Buffer.concat(chunks).toString("utf8") };
}

async function runExec(
  container: Docker.Container,
  cmd: string[],
): Promise<{ code: number; stdout: string; stderr: string }> {
  const exec = await container.exec({
    Cmd: cmd,
    AttachStdout: true,
    AttachStderr: true,
    User: "65534:65534",
  });
  const stream = (await exec.start({ hijack: true, stdin: false })) as Readable;
  const out = chunksCollector();
  const err = chunksCollector();
  docker.modem.demuxStream(stream, out.stream, err.stream);
  await new Promise<void>((resolve, reject) => {
    stream.on("end", resolve);
    stream.on("error", reject);
  });
  let info = await exec.inspect();
  while (info.Running) {
    await new Promise((resolve) => setTimeout(resolve, 25));
    info = await exec.inspect();
  }
  return { code: info.ExitCode ?? -1, stdout: out.text(), stderr: err.text() };
}

export async function ensureRunnerImage(): Promise<void> {
  try {
    await docker.getImage(IMAGE).inspect();
    return;
  } catch {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    await execFileAsync(
      "docker",
      ["build", "-f", "apps/judge/Dockerfile.runner", "-t", IMAGE, "apps/judge"],
      { cwd: root, maxBuffer: 20 * 1024 * 1024 },
    );
  }
}

export interface SandboxOutcome {
  stdout: string;
  stderr: string;
  ms: number;
  error?: "CE" | "TLE" | "ML";
}

/** Песочница для теории: те же ограничения, но без тестов и без рейтинга. */
export async function runSandbox(code: string): Promise<SandboxOutcome> {
  await ensureRunnerImage();
  await fs.mkdir(SANDBOX_TMP_ROOT, { recursive: true });
  const workDir = await fs.mkdtemp(path.join(SANDBOX_TMP_ROOT, "php-ex-sandbox-"));
  await fs.writeFile(path.join(workDir, "sandbox.php"), code, "utf8");
  // mkdtemp создаёт каталог с 0700 — sibling-контейнер работает под 65534 и не смог
  // бы прочитать /code на нативном Linux-хосте (Docker Desktop/WSL2 пробрасывает иначе).
  await fs.chmod(workDir, 0o755);
  const seccomp = JSON.stringify(
    JSON.parse(await fs.readFile(fileURLToPath(new URL("../seccomp.json", import.meta.url)), "utf8")),
  );
  let container: Docker.Container | undefined;
  try {
    container = await docker.createContainer({
      Image: IMAGE,
      Entrypoint: [],
      Cmd: ["tail", "-f", "/dev/null"],
      User: "65534:65534",
      HostConfig: {
        NetworkMode: "none",
        ReadonlyRootfs: true,
        Tmpfs: { "/tmp": "rw,size=32m" },
        Memory: 128 * 1024 * 1024,
        MemorySwap: 128 * 1024 * 1024,
        NanoCpus: 500_000_000,
        PidsLimit: 64,
        CapDrop: ["ALL"],
        SecurityOpt: ["no-new-privileges", `seccomp=${seccomp}`],
        Binds: [`${hostBindSource(SANDBOX_HOST_TMP_ROOT, workDir)}:/code:ro`],
      },
    });
    await container.start();

    const lint = await runExec(container, ["php", "-l", "/code/sandbox.php"]);
    if (lint.code !== 0) {
      return { stdout: "", stderr: (lint.stdout + lint.stderr).slice(0, 16_384), ms: 0, error: "CE" };
    }

    const started = Date.now();
    const run = await runExec(container, [
      "sh", "-c",
      `timeout -k 0.3 2.0 php -d disable_functions=${DISABLED} -d memory_limit=128M -d display_errors=stderr /code/sandbox.php`,
    ]);
    const ms = Date.now() - started;
    if (run.code === 137 || /Allowed memory size/i.test(run.stderr)) {
      return { stdout: "", stderr: run.stderr.slice(0, 16_384), ms, error: "ML" };
    }
    if (run.code === 124 || run.code === 143 || /Terminated/i.test(run.stderr)) {
      return { stdout: "", stderr: run.stderr.slice(0, 16_384), ms, error: "TLE" };
    }
    return {
      stdout: run.stdout.slice(0, 16_384),
      stderr: run.stderr.slice(0, 16_384),
      ms,
    };
  } finally {
    if (container) await container.remove({ force: true }).catch(() => undefined);
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function judge(candidate: JudgeCase): Promise<JudgeOutcome> {
  await ensureRunnerImage();
  const timeLimitMs = candidate.timeLimitMs ?? 2000;
  const memoryLimitMb = candidate.memoryLimitMb ?? 128;
  await fs.mkdir(WORKDIR_ROOT, { recursive: true });
  const workDir = await fs.mkdtemp(path.join(WORKDIR_ROOT, "php-ex-"));
  const codePath = path.join(workDir, "solution.php");
  await fs.writeFile(codePath, candidate.code, "utf8");
  // mkdtemp создаёт каталог с 0700 — sibling работает под 65534 (см. runSandbox выше).
  await fs.chmod(workDir, 0o755);

  const seccomp = JSON.stringify(
    JSON.parse(await fs.readFile(fileURLToPath(new URL("../seccomp.json", import.meta.url)), "utf8")),
  );

  let container: Docker.Container | undefined;
  try {
    container = await docker.createContainer({
      Image: IMAGE,
      Entrypoint: [],
      Cmd: ["tail", "-f", "/dev/null"],
      User: "65534:65534",
      HostConfig: {
        NetworkMode: "none",
        ReadonlyRootfs: true,
        Tmpfs: { "/tmp": "rw,size=32m" },
        Memory: memoryLimitMb * 1024 * 1024,
        MemorySwap: memoryLimitMb * 1024 * 1024,
        NanoCpus: 500_000_000,
        PidsLimit: 64,
        CapDrop: ["ALL"],
        SecurityOpt: ["no-new-privileges", `seccomp=${seccomp}`],
        Binds: [`${hostBindSource(HOST_WORKDIR_ROOT, workDir)}:/code:ro`],
      },
    });
    await container.start();

    const lint = await runExec(container, ["php", "-l", "/code/solution.php"]);
    if (lint.code !== 0) {
      return {
        verdict: "CE",
        ms: 0,
        message: (lint.stdout + lint.stderr).trim().slice(0, 2000),
        tests: candidate.tests.map((test) => toPublicResult({ ...test, status: "skipped", ms: 0 })),
      };
    }

    const results: JudgeTestResult[] = [];
    let totalMs = 0;
    let verdict: VerdictCode = "AC";
    let message: string | null = null;
    const timeout = (timeLimitMs / 1000).toFixed(1);

    for (const test of candidate.tests) {
      // Запрос больше не пишется в workDir (он смонтирован как /code:ro — пользователь
      // мог бы прочитать /code/request_N.json вместе со скрытыми args). JSON уходит
      // в harness через stdin (§7.3) — heredoc с одинарно-кавыченным делимитером:
      // тело heredoc по POSIX полностью литерально (без раскрытия $/`` и без
      // обработки бэкслашей, в отличие от printf %s, который некоторые sh/printf
      // ломают на `\\`). JSON.stringify всегда однострочный, поэтому совпасть
      // со строкой-делимитером не может. Без dockerode hijack-stdin — надёжно
      // на Windows-хосте.
      const run = await runExec(container, [
        "sh", "-c",
        `cat <<'PHPEX_REQUEST_EOF' | timeout -k 0.3 ${timeout} php ` +
          `-d disable_functions=${DISABLED} ` +
          `-d memory_limit=${memoryLimitMb}M ` +
          `-d display_errors=stderr /runner/harness.php\n` +
          `${JSON.stringify({
            code_path: "/code/solution.php",
            entrypoint: candidate.entrypoint,
            args: test.input,
          })}\n` +
          `PHPEX_REQUEST_EOF\n`,
      ]);

      const failedMemory = run.code === 137 || /Allowed memory size/i.test(run.stderr);
      const timedOut = run.code === 124 || run.code === 143 || /Terminated/i.test(run.stderr);
      if (failedMemory) {
        verdict = "ML";
        message = "Превышен лимит памяти";
        results.push({ ...test, status: "FAIL", ms: 0 });
        break;
      }
      if (timedOut) {
        verdict = "TLE";
        message = `Превышен лимит времени ${timeLimitMs} мс`;
        results.push({ ...test, status: "FAIL", ms: timeLimitMs });
        break;
      }

      const line = run.stdout.trim().split("\n").at(-1) ?? "";
      let parsed: HarnessResult | null = null;
      try {
        parsed = JSON.parse(line) as HarnessResult;
      } catch {
        parsed = null;
      }

      if (!parsed) {
        verdict = "RE";
        // stderr/stdout могут содержать вывод пользователя и детали скрытого теста —
        // для закрытых тестов сообщение общее, без деталей (номер теста публичен).
        message = test.is_open
          ? (run.stderr || run.stdout || "harness не вернул JSON").trim().slice(0, 2000)
          : `Тест ${test.n}: ошибка во время выполнения`;
        results.push({ ...test, status: "FAIL", ms: 0 });
        break;
      }
      if (!parsed.ok) {
        verdict = "RE";
        // parsed.error — текст исключения, контролируемый пользователем (может
        // включать скрытые args); для закрытых тестов он не отдаётся наружу.
        message = test.is_open
          ? parsed.error.slice(0, 2000)
          : `Тест ${test.n}: ошибка во время выполнения`;
        results.push({ ...test, status: "FAIL", ms: parsed.ms });
        break;
      }

      totalMs += parsed.ms;
      const matches = compareValues(test.expected, parsed.value);
      results.push({
        n: test.n,
        is_open: test.is_open,
        input: test.input,
        expected: test.is_open ? test.expected : undefined,
        got: test.is_open ? parsed.value : undefined,
        status: matches ? "OK" : "FAIL",
        ms: parsed.ms,
      });
      if (!matches) {
        verdict = "WA";
        message = `Тест ${test.n}: результат не совпал с эталоном`;
        break;
      }
    }

    for (const test of candidate.tests.slice(results.length)) {
      results.push({ ...test, status: "skipped", ms: 0 });
    }

    return { verdict, ms: totalMs, message, tests: results.map(toPublicResult) };
  } finally {
    if (container) await container.remove({ force: true }).catch(() => undefined);
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
