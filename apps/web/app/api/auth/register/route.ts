import { cookies } from "next/headers";
import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, createSession, sessionCookieMaxAge, GUEST_COOKIE } from "@/lib/auth-core";
import { registerSchema, toPublicUser } from "@/lib/auth-validation";
import { forbidden, originAllowed } from "@/lib/csrf";
import { migrateGuest } from "@/lib/guest-migration";

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: parsed.error.issues[0]?.message ?? "Некорректные данные" } },
      { status: 400 },
    );
  }
  const { nick, email, password } = parsed.data;

  const exists = await prisma.user.findFirst({ where: { OR: [{ email }, { nick }] }, select: { id: true } });
  if (exists) {
    return NextResponse.json(
      { error: { code: "CONFLICT", message: "Email или ник уже заняты" } },
      { status: 409 },
    );
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: { nick, email, passwordHash, isGuest: false },
  });

  // Переносим гостевые решения, если гость решал задачи до регистрации.
  let migration = { migrated: false, credited: 0, tasks: 0 };
  const guestToken = (await cookies()).get(GUEST_COOKIE)?.value;
  if (guestToken) {
    const guestUser = await prisma.user.findUnique({ where: { guestToken }, select: { id: true, isGuest: true } });
    if (guestUser?.isGuest) migration = await migrateGuest(guestUser.id, user.id);
  }

  const token = await createSession(user.id);
  const response = NextResponse.json({
    user: toPublicUser(user),
    migration,
  }, { status: 201 });
  response.cookies.set("php_ex_session", token, {
    httpOnly: true, sameSite: "lax",
    secure: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").protocol === "https:",
    path: "/", maxAge: sessionCookieMaxAge(),
  });
  // Гостевая cookie больше не нужна.
  response.cookies.delete("php_ex_guest");
  return response;
}
