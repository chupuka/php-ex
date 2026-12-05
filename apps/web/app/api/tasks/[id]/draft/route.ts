import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, originAllowed } from "@/lib/csrf";
import { withDbDeadline } from "@/lib/db-guard";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Войдите в аккаунт" } }, { status: 401 });
  if (!originAllowed(request)) return forbidden();

  const taskId = Number((await params).id);
  if (!Number.isInteger(taskId)) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный ID" } }, { status: 400 });
  }
  const parsed = z.object({ code: z.string().max(50_000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректное тело" } }, { status: 400 });
  }

  await withDbDeadline(
    () => prisma.draft.upsert({
      where: { userId_taskId: { userId: user.id, taskId } },
      create: { userId: user.id, taskId, code: parsed.data.code },
      update: { code: parsed.data.code },
    }),
    () => null,
  );
  return new Response(null, { status: 204 });
}
