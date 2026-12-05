/**
 * Dev guard: если PostgreSQL выключена, Prisma ждёт ~5 с на connect_timeout
 * и шумит в консоль. Перед запросом делаем быстрый TCP-проб (300 мс) и сразу
 * отдаём локальный fallback; ribosomal timeout 1.2 с — страховка. В проде
 * всё работает как обычно.
 */
import net from "node:net";

export const DB_DEADLINE_MS = 1200;
const PROBE_MS = 300;
const COOLDOWN_MS = 30_000;

let availability: { ok: boolean; until: number } | null = null;

export function devDbDeadlineEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}

/** Быстрый TCP-проб к хосту из DATABASE_URL (без утечки секретов в логи). */
function probeDatabase(): Promise<boolean> {
  const raw = process.env.DATABASE_URL;
  if (!raw) return Promise.resolve(false);
  let url: URL;
  try { url = new URL(raw); } catch { return Promise.resolve(false); }
  const host = url.hostname;
  const port = Number(url.port || 5432);
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const finish = (ok: boolean) => { socket.destroy(); resolve(ok); };
    socket.setTimeout(PROBE_MS, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

export async function dbReachable(): Promise<boolean> {
  if (!devDbDeadlineEnabled()) return true;
  if (availability && Date.now() < availability.until) return availability.ok;
  const ok = await probeDatabase();
  availability = { ok, until: Date.now() + COOLDOWN_MS };
  return ok;
}

/** Гонка запроса к БД с таймером; проигравший таймер не держит процесс. */
export async function withDbDeadline<T>(work: () => Promise<T>, fallback: () => T): Promise<T> {
  if (!devDbDeadlineEnabled()) return work();
  // Важно: проверяем ДО создания промиса, иначе запрос к Prisma уже стартует.
  if (!(await dbReachable())) return fallback();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<T>((resolve) => {
    timer = setTimeout(() => {
      availability = { ok: false, until: Date.now() + COOLDOWN_MS };
      resolve(fallback());
    }, DB_DEADLINE_MS);
    timer.unref?.();
  });
  try {
    return await Promise.race([work(), deadline]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/P100[0-9]|Can't reach database/i.test(message)) {
      availability = { ok: false, until: Date.now() + COOLDOWN_MS };
    }
    return fallback();
  } finally {
    clearTimeout(timer);
  }
}
