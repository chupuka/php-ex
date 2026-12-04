import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, originAllowed } from "@/lib/csrf";
import { allow } from "@/lib/rate-limit";
import { runSandbox, type SandboxResult } from "@/lib/sandbox";

/**
 * IP клиента — hash XFF (без сырого IP в rate-limit-ключе).
 * Аудит-2 (known bug): первый элемент XFF контролирует сам клиент → спуфинг ключа.
 * Берём ПОСЛЕДНИЙ элемент — его дописал ближайший к серверу доверенный прокси.
 */
function clientIpHash(request: Request): string {
  const hops = request.headers.get("x-forwarded-for")?.split(",").map((h) => h.trim()).filter(Boolean) ?? [];
  const ip = hops.at(-1) ?? "local";
  return createHash("sha256").update(ip).digest("hex");
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const user = await getCurrentUser();
  const key = user ? `u:${user.id}` : `ip:${clientIpHash(request)}`;
  if (!(await allow("sandbox", key, 20))) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много запусков" } }, { status: 429 });
  }

  const parsed = z.object({ code: z.string().min(1).max(20_000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный код" } }, { status: 400 });
  }

  // CE/TLE/ML и обычные результаты (включая runtime-ошибки кода пользователя) —
  // это 200 с телом SandboxResult; сюда попадают только инфраструктурные сбои
  // (Docker daemon, сборка образа, окружение) → structured 503, не unhandled 500.
  let result: SandboxResult;
  try {
    result = await runSandbox(parsed.data.code);
  } catch (err) {
    console.error("[sandbox] недоступна:", err);
    const message = err instanceof Error ? err.message : "Неизвестная ошибка песочницы";
    return NextResponse.json({ error: { code: "SANDBOX_UNAVAILABLE", message } }, { status: 503 });
  }
  return NextResponse.json(result);
}
