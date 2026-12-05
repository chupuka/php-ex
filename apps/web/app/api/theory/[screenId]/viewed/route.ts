import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, originAllowed } from "@/lib/csrf";
import { withDbDeadline } from "@/lib/db-guard";

export async function POST(request: Request, { params }: { params: Promise<{ screenId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Войдите в аккаунт" } }, { status: 401 });
  if (!originAllowed(request)) return forbidden();

  const screenId = Number((await params).screenId);
  if (!Number.isInteger(screenId)) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный ID" } }, { status: 400 });
  }
  const screen = await withDbDeadline(
    () => prisma.theoryScreen.findUnique({ where: { id: screenId }, select: { id: true } }),
    () => null,
  );
  if (!screen) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Экран не найден" } }, { status: 404 });

  await withDbDeadline(
    () => prisma.theoryProgress.upsert({
      where: { userId_screenId: { userId: user.id, screenId } },
      create: { userId: user.id, screenId, viewedAt: new Date() },
      update: { viewedAt: new Date() },
    }),
    () => null,
  );
  return new Response(null, { status: 204 });
}
