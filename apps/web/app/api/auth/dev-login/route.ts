import { randomUUID } from "node:crypto";
import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { forbidden, originAllowed } from "@/lib/csrf";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session-cookie";

/** Временный DB-backed вход для смоуков T05–T06; полноценный Auth.js — T12. */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || process.env.ENABLE_DEV_LOGIN !== "1") {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Недоступно" } }, { status: 404 });
  }
  if (!originAllowed(request)) return forbidden();

  const parsed = z.object({ nick: z.string().min(2).max(24) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный ник" } }, { status: 400 });
  }

  const nick = parsed.data.nick;
  const user = await prisma.user.upsert({
    where: { email: `${nick}@php-ex.local` },
    create: { nick, email: `${nick}@php-ex.local` },
    update: {},
  });
  const token = randomUUID();
  await prisma.session.create({
    data: { token, userId: user.id, expiresAt: new Date(Date.now() + 7 * 86_400_000) },
  });

  const response = NextResponse.json({ ok: true, nick: user.nick });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(7 * 86_400));
  return response;
}
