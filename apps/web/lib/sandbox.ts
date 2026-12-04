import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Writable, type Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import Docker from "dockerode";

const docker = new Docker();
const IMAGE = process.env.JUDGE_IMAGE ?? "php-ex-runner:8.6";
// Аудит-2 (P2): getenv — вернёт env контейнера (PATH и подобные), секретов нет.
const DISABLED = "exec,shell_exec,system,passthru,proc_open,popen,pcntl_exec,dl,putenv,getenv";

/**
 * Корень временных каталогов песочницы и его хост-представление.
 * Nested Docker: контейнер песочницы создаётся как sibling (тот же daemon), поэтому
 * bind-источник интерпретируется daemon-ом НА ХОСТЕ. Путь, видимый внутри web
 * (/tmp/..., /app/.sandbox-tmp), на хосте не существует — sibling получал пустой
 * /code и «Could not open input file: /code/sandbox.php».
 * - локально (host Node): env не задан → os.tmpdir(), контейнерный путь = хост-путь;
 * - compose: SANDBOX_TMP_DIR = /app/.sandbox-tmp (под bind-ом .:/app — общий каталог),
 *   SANDBOX_HOST_TMP_DIR = тот же каталог глазами хоста.
 */
const TMP_ROOT = process.env.SANDBOX_TMP_DIR?.trim() || os.tmpdir();
const HOST_TMP_ROOT = process.env.SANDBOX_HOST_TMP_DIR?.trim() || TMP_ROOT;

/** Bind-источник для sibling-контейнера: хост-корень + basename(workDir). */
function hostBindSource(workDir: string): string {
  return path.join(HOST_TMP_ROOT, path.basename(workDir)).replace(/\\/g, "/");
}

/** Маркер корня проекта: apps/judge/seccomp.json встречается только в репозитории. */
const ROOT_MARKER = path.join("apps", "judge", "seccomp.json");

export interface SandboxResult {
  stdout: string;
  stderr: string;
  ms: number;
  error?: "CE" | "TLE" | "ML";
}

/**
 * Инфраструктурный сбой окружения (Docker daemon недоступен, образ не собрался,
 * не найден корень проекта). Это НЕ результат кода пользователя — CE/TLE/ML
 * остаются обычными SandboxResult. Route маппит эту ошибку в 503.
 */
export class SandboxUnavailableError extends Error {}

function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function hasRootMarker(dir: string): boolean {
  return existsSync(path.join(dir, ROOT_MARKER));
}

function walkUpToRoot(from: string): string | undefined {
  let dir = path.resolve(from);
  for (;;) {
    if (hasRootMarker(dir)) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

/**
 * Корень проекта без хрупкого `process.cwd() + "../.."`:
 * 1) PROJECT_ROOT (compose задаёт /app);
 * 2) подъём от cwd до маркера apps/judge/seccomp.json (локально cwd = apps/web);
 * 3) подъём от каталога этого модуля (import.meta.url/fileURLToPath) — последний
 *    fallback: bundler может подменить путь (`.next/server/...`).
 */
function projectRoot(): string {
  const envRoot = process.env.PROJECT_ROOT?.trim();
  if (envRoot && hasRootMarker(envRoot)) return envRoot;
  const viaCwd = walkUpToRoot(process.cwd());
  if (viaCwd) return viaCwd;
  try {
    const viaModule = walkUpToRoot(path.dirname(fileURLToPath(import.meta.url)));
    if (viaModule) return viaModule;
  } catch {
    // import.meta.url недоступен или подменён bundler-ом — остаётся cwd-ветка.
  }
  throw new SandboxUnavailableError(
    `Не найден корень проекта (маркер ${ROOT_MARKER}); задайте PROJECT_ROOT явно`,
  );
}

function dockerUnavailableMessage(err: unknown): string {
  const endpoint = process.env.DOCKER_HOST?.trim() || "/var/run/docker.sock";
  return (
    `Docker daemon недоступен (${endpoint}): ${errMessage(err)}. ` +
    "В compose примонтируйте /var/run/docker.sock в сервис web; локально — запустите Docker."
  );
}

function imageBuildMessage(err: unknown): string {
  if ((err as NodeJS.ErrnoException | null)?.code === "ENOENT") {
    return (
      `Не удалось собрать образ ${IMAGE}: docker CLI не найден. ` +
      "В compose-образе web он включён (docker-cli); локально установите Docker. " +
      "Либо prebuild образа заранее: docker compose build runner-image."
    );
  }
  const stderr = (err as { stderr?: unknown }).stderr;
  const detail = typeof stderr === "string" && stderr.trim() ? stderr.trim().slice(-2000) : errMessage(err);
  return `Не удалось собрать образ ${IMAGE} (docker build): ${detail}`;
}

function collector() {
  const chunks: Buffer[] = [];
  const stream = new Writable({ write(chunk: Buffer, _encoding, callback) { chunks.push(Buffer.from(chunk)); callback(); } });
  return { stream, text: () => Buffer.concat(chunks).toString("utf8") };
}

async function exec(container: Docker.Container, cmd: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  const run = await container.exec({ Cmd: cmd, AttachStdout: true, AttachStderr: true, User: "65534:65534" });
  const stream = (await run.start({ hijack: true, stdin: false })) as Readable;
  const out = collector();
  const err = collector();
  docker.modem.demuxStream(stream, out.stream, err.stream);
  await new Promise<void>((resolve, reject) => {
    stream.on("end", resolve);
    stream.on("error", reject);
  });
  let info = await run.inspect();
  while (info.Running) {
    await new Promise((resolve) => setTimeout(resolve, 25));
    info = await run.inspect();
  }
  return { code: info.ExitCode ?? -1, stdout: out.text(), stderr: err.text() };
}

async function ensureImage(): Promise<void> {
  // Явная проверка daemon: без неё при недоступном сокете получаем малопонятный
  // "spawn docker ENOENT" вместо внятной 503 с причиной.
  try {
    await docker.ping();
  } catch (err) {
    throw new SandboxUnavailableError(dockerUnavailableMessage(err));
  }
  const exists = await docker.getImage(IMAGE).inspect().then(() => true).catch(() => false);
  if (exists) return;
  // Сборка через CLI (в compose-образе web добавлены пакеты docker-cli + docker-cli-buildx,
  // контекст apps/judge доступен через bind mount .:/app).
  // SECURITY: единственный exec вне контейнера песочницы — фиксированная команда
  // `docker build` с константными аргументами; пользовательский ввод сюда не попадает.
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  try {
    await promisify(execFile)("docker", ["build", "-f", "apps/judge/Dockerfile.runner", "-t", IMAGE, "apps/judge"], {
      cwd: projectRoot(),
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch (err) {
    throw new SandboxUnavailableError(imageBuildMessage(err));
  }
}

async function seccompJson(): Promise<string> {
  const file = path.join(projectRoot(), ROOT_MARKER);
  try {
    return JSON.stringify(JSON.parse(await fs.readFile(file, "utf8")));
  } catch (err) {
    throw new SandboxUnavailableError(`Не удалось прочитать seccomp-профиль (${file}): ${errMessage(err)}`);
  }
}

/** Те же ограничения, что у judge (§7.2), но без тестов и рейтинга. */
export async function runSandbox(code: string): Promise<SandboxResult> {
  await ensureImage();
  await fs.mkdir(TMP_ROOT, { recursive: true });
  const workDir = await fs.mkdtemp(path.join(TMP_ROOT, "php-ex-sandbox-"));
  await fs.writeFile(path.join(workDir, "sandbox.php"), code, "utf8");
  // mkdtemp создаёт каталог с 0700 — sibling-контейнер работает под 65534 и не смог
  // бы прочитать /code на нативном Linux-хосте (Docker Desktop/WSL2 пробрасывает иначе).
  await fs.chmod(workDir, 0o755);
  const seccomp = await seccompJson();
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
        Binds: [`${hostBindSource(workDir)}:/code:ro`],
      },
    });
    await container.start();

    const lint = await exec(container, ["php", "-l", "/code/sandbox.php"]);
    if (lint.code !== 0) {
      return { stdout: "", stderr: (lint.stdout + lint.stderr).slice(0, 16_384), ms: 0, error: "CE" };
    }

    const started = Date.now();
    const run = await exec(container, [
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
    return { stdout: run.stdout.slice(0, 16_384), stderr: run.stderr.slice(0, 16_384), ms };
  } finally {
    if (container) await container.remove({ force: true }).catch(() => undefined);
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
