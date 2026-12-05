import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withDbDeadline } from "@/lib/db-guard";

/** Эталоны открываются только после первой AC по задаче. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Войдите в аккаунт" } }, { status: 401 });

  const taskId = Number((await params).id);
  const progress = await withDbDeadline(
    () => prisma.taskProgress.findUnique({ where: { userId_taskId: { userId: user.id, taskId } } }),
    () => null,
  );
  if (!progress?.firstAcAt) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message: "Решите задачу, чтобы увидеть решения" } }, { status: 403 });
  }

  const solutions = await withDbDeadline(
    () => prisma.solution.findMany({ where: { taskId }, orderBy: { id: "asc" } }),
    () => [] as Awaited<ReturnType<typeof prisma.solution.findMany>>,
  );
  return NextResponse.json({ items: solutions });
}
