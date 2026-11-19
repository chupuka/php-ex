import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Writable, type Readable } from "node:stream";
import Docker from "dockerode";

const docker = new Docker();
const IMAGE = process.env.JUDGE_IMAGE ?? "php-ex-runner:8.5";
const DISABLED = "exec,shell_exec,system,passthru,proc_open,popen,pcntl_exec,dl,putenv";

export interface SandboxResult {
  stdout: string;
  stderr: string;
  ms: number;
  error?: "CE" | "TLE" | "ML";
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

async function ensureImage() {
  const exists = await docker.getImage(IMAGE).inspect().then(() => true).catch(() => false);
  if (exists) return;
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const root = path.resolve(process.cwd(), "../..");
  await promisify(execFile)("docker", ["build", "-f", "apps/judge/Dockerfile.runner", "-t", IMAGE, "apps/judge"], {
    cwd: root,
    maxBuffer: 20 * 1024 * 1024,
  });
}

/** Те же ограничения, что у judge (§7.2), но без тестов и рейтинга. */
export async function runSandbox(code: string): Promise<SandboxResult> {
  await ensureImage();
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "php-ex-sandbox-"));
  await fs.writeFile(path.join(workDir, "sandbox.php"), code, "utf8");
  const seccomp = JSON.stringify(
    JSON.parse(await fs.readFile(path.resolve(process.cwd(), "../../apps/judge/seccomp.json"), "utf8")),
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
