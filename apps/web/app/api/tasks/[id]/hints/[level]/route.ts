import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, originAllowed } from "@/lib/csrf";
import { allow } from "@/lib/rate-limit";
import { withDbDeadline } from "@/lib/db-guard";

export async function POST(request: Request, { params }: { params: Promise<{ id: string; level: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Войдите в аккаунт" } }, { status: 401 });
  if (!originAllowed(request)) return forbidden();
  if (!(await allow("hint", String(user.id), 20))) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много запросов" } }, { status: 429 });
  }

  const { id, level: rawLevel } = await params;
  const taskId = Number(id);
  const level = Number(rawLevel);
  if (!Number.isInteger(taskId) || (level !== 1 && level !== 2)) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный уровень подсказки" } }, { status: 400 });
  }
  const parsed = z.object({ confirm: z.literal(true) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Подтвердите списание" } }, { status: 400 });
  }

  const hint = await withDbDeadline(
    () => prisma.hint.findUnique({ where: { taskId_level: { taskId, level } } }),
    () => null,
  );
  if (!hint) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Подсказка не найдена" } }, { status: 404 });

  const purchaseKey = { userId_hintId: { userId: user.id, hintId: hint.id } };
  const existing = await withDbDeadline(
    () => prisma.hintPurchase.findUnique({ where: purchaseKey }),
    () => null,
  );
  if (existing) {
    const current = await withDbDeadline(
      () => prisma.user.findUnique({ where: { id: user.id }, select: { rating: true } }),
      () => ({ rating: 0 }),
    );
    return NextResponse.json({ text: hint.text, delta: 0, rating: current?.rating ?? 0, already_purchased: true });
  }

  const rating = await withDbDeadline(
    () => prisma.$transaction(async (tx) => {
      await tx.hintPurchase.create({ data: { userId: user.id, hintId: hint.id } });
      await tx.ratingEvent.create({
        data: { userId: user.id, delta: -hint.cost, reason: "hint", taskId },
      });
      const updated = await tx.user.update({
        where: { id: user.id },
        data: { rating: { increment: -hint.cost } },
        select: { rating: true },
      });
      return updated.rating;
    }),
    () => null,
  );
  if (rating === null) {
    // Гонка/P2002 (уже куплено) или недоступная БД — без 5xx, отдаём текущий рейтинг.
    const current = await withDbDeadline(
      () => prisma.user.findUnique({ where: { id: user.id }, select: { rating: true } }),
      () => ({ rating: 0 }),
    );
    return NextResponse.json({ text: hint.text, delta: 0, rating: current?.rating ?? 0, already_purchased: true });
  }
  return NextResponse.json({ text: hint.text, delta: -hint.cost, rating });
}
