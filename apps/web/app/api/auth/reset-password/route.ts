import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth-core";
import { resetPasswordSchema } from "@/lib/auth-validation";
import { forbidden, originAllowed } from "@/lib/csrf";

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const parsed = resetPasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректные данные" } }, { status: 400 });
  }

  // Токен одноразовый и живёт 1 час; TTL проверяется запросом, удаление — в транзакции.
  const found = await prisma.verificationToken.findFirst({
    where: { token: parsed.data.token, type: "password_reset", expires: { gt: new Date() } },
  });
  if (!found) {
    return NextResponse.json({ error: { code: "INVALID_TOKEN", message: "Ссылка недействительна или истекла" } }, { status: 400 });
  }

  // AUTH-01: определяем пользователя по токену, чтобы в транзакции
  // инвалидировать все его сессии (и только его).
  const user = await prisma.user.findUnique({ where: { email: found.identifier }, select: { id: true } });
  if (!user) {
    return NextResponse.json({ error: { code: "INVALID_TOKEN", message: "Ссылка недействительна или истекла" } }, { status: 400 });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
    prisma.verificationToken.delete({ where: { identifier_token: { identifier: found.identifier, token: found.token } } }),
  ]);
  return NextResponse.json({ ok: true });
}
