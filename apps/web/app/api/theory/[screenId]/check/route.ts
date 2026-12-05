import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@php-ex/db";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, originAllowed } from "@/lib/csrf";
import { allow } from "@/lib/rate-limit";
import { withDbDeadline } from "@/lib/db-guard";
import { runSandbox, type SandboxResult } from "@/lib/sandbox";

/**
 * Проверка практического шага теории: запускаем код пользователя в песочнице,
 * сравниваем stdout с эталонным выводом (результат выполнения exampleCode),
 * и только при совпадении отмечаем шаг решённым и сохраняем код.
 *
 * Эталонный вывод считается один раз и кэшируется в памяти процесса (TTL 10 мин):
 * исходный exampleCode — эталон курса, а не скрытый тест.
 */
const EXPECTED_TTL_MS = 10 * 60_000;
const expectedCache = new Map<number, { value: string; expires: number }>();

const normalize = (value: string) => value.replace(/\r\n/g, "\n").trimEnd();

async function expectedOutput(screenId: number, referenceCode: string): Promise<string | null> {
  const cached = expectedCache.get(screenId);
  if (cached && cached.expires > Date.now()) return cached.value;
  let result: SandboxResult;
  try {
    result = await runSandbox(referenceCode);
  } catch {
    return null;
  }
  if (result.error || result.stderr.trim()) return null;
  const value = normalize(result.stdout);
  expectedCache.set(screenId, { value, expires: Date.now() + EXPECTED_TTL_MS });
  return value;
}

export async function POST(request: Request, { params }: { params: Promise<{ screenId: string }> }) {
  if (!originAllowed(request)) return forbidden();
  const user = await getCurrentUser();
  if (!(await allow("sandbox", user ? `u:${user.id}` : `ip:theory`, 20))) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много запусков" } }, { status: 429 });
  }

  const screenId = Number((await params).screenId);
  const parsed = z.object({ code: z.string().min(1).max(20_000) }).safeParse(await request.json().catch(() => null));
  if (!Number.isInteger(screenId) || !parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректные данные" } }, { status: 400 });
  }
  const screen = await withDbDeadline(
    () => prisma.theoryScreen.findUnique({ where: { id: screenId }, select: { id: true, exampleCode: true } }),
    () => null,
  );
  if (!screen) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Экран не найден" } }, { status: 404 });

  let result: SandboxResult;
  try {
    result = await runSandbox(parsed.data.code);
  } catch (err) {
    console.error("[theory-check] песочница недоступна:", err);
    return NextResponse.json({ error: { code: "SANDBOX_UNAVAILABLE", message: "Песочница недоступна" } }, { status: 503 });
  }

  const stdout = normalize(result.stdout);
  const expected = await expectedOutput(screenId, screen.exampleCode);
  const runtimeOk = !result.error && !result.stderr.trim();
  const verdict = !runtimeOk ? "RE" : expected === null || stdout !== expected ? "WA" : "AC";

  let saved = false;
  if (verdict === "AC" && user) {
    await withDbDeadline(
      () => prisma.theoryProgress.upsert({
        where: { userId_screenId: { userId: user.id, screenId } },
        create: { userId: user.id, screenId, solvedAt: new Date(), code: parsed.data.code },
        update: { solvedAt: new Date(), code: parsed.data.code },
      }),
      () => null,
    );
    saved = true;
  }

  return NextResponse.json({
    verdict,
    stdout: result.stdout,
    stderr: result.stderr,
    ms: result.ms,
    expected: verdict === "AC" ? undefined : expected ?? undefined,
    saved,
  });
}
