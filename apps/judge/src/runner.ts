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
  input: unknown[];
  expected?: unknown;
  got?: unknown;
  status: "OK" | "FAIL" | "skipped";
  ms: number;
}

export interface JudgeOutcome {
  verdict: VerdictCode;
  ms: number;
  message: string | null;
  tests: JudgeTestResult[];
}

const IMAGE = process.env.JUDGE_IMAGE ?? "php-ex-runner:8.5";
const DISABLED = "exec,shell_exec,system,passthru,proc_open,popen,pcntl_exec,dl,putenv";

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
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "php-ex-sandbox-"));
  await fs.writeFile(path.join(workDir, "sandbox.php"), code, "utf8");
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
        Binds: [`${workDir.replace(/\\/g, "/")}:/code:ro`],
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
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "php-ex-"));
  const codePath = path.join(workDir, "solution.php");
  await fs.writeFile(codePath, candidate.code, "utf8");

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
        Binds: [`${workDir.replace(/\\/g, "/")}:/code:ro`],
      },
    });
    await container.start();

    const lint = await runExec(container, ["php", "-l", "/code/solution.php"]);
    if (lint.code !== 0) {
      return {
        verdict: "CE",
        ms: 0,
        message: (lint.stdout + lint.stderr).trim().slice(0, 2000),
        tests: candidate.tests.map((test) => ({ ...test, status: "skipped", ms: 0 })),
      };
    }

    const results: JudgeTestResult[] = [];
    let totalMs = 0;
    let verdict: VerdictCode = "AC";
    let message: string | null = null;
    const timeout = (timeLimitMs / 1000).toFixed(1);

    for (const test of candidate.tests) {
      const requestPath = path.join(workDir, `request_${test.n}.json`);
      await fs.writeFile(requestPath, JSON.stringify({
        code_path: "/code/solution.php",
        entrypoint: candidate.entrypoint,
        args: test.input,
      }), "utf8");
      // Harness по-прежнему читает JSON из stdin (§7.3): конвейер cat внутри контейнера
      // надёжнее, чем dockerode hijack-stdin на Windows.
      const run = await runExec(container, [
        "sh", "-c",
        `cat /code/request_${test.n}.json | timeout -k 0.3 ${timeout} php ` +
          `-d disable_functions=${DISABLED} ` +
          `-d memory_limit=${memoryLimitMb}M ` +
          `-d display_errors=stderr /runner/harness.php`,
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
        message = (run.stderr || run.stdout || "harness не вернул JSON").trim().slice(0, 2000);
        results.push({ ...test, status: "FAIL", ms: 0 });
        break;
      }
      if (!parsed.ok) {
        verdict = "RE";
        message = parsed.error.slice(0, 2000);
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

    return { verdict, ms: totalMs, message, tests: results };
  } finally {
    if (container) await container.remove({ force: true }).catch(() => undefined);
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
