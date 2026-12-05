import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { getActor } from "@/lib/guest";
import { withDbDeadline } from "@/lib/db-guard";
import { sanitizeTestResultsForClient } from "@/lib/serialize-task";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor.userId) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Войдите в аккаунт" } }, { status: 401 });

  const id = Number((await params).id);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный ID" } }, { status: 400 });
  }

  const submission = await withDbDeadline(
    () => prisma.submission.findUnique({ where: { id } }),
    () => null,
  );
  if (!submission || submission.userId !== actor.userId) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Отправка не найдена" } }, { status: 404 });
  }

  return NextResponse.json({
    status: submission.status,
    verdict: submission.verdict,
    ms: submission.ms,
    rating_delta: submission.ratingDelta,
    msg: submission.message,
    // Скрытые тесты: без `input`/`expected`/`got` для клиента.
    tests: sanitizeTestResultsForClient(submission.testResultsJson ?? []),
  });
}
