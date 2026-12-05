import { randomUUID } from "node:crypto";
import { prisma } from "@php-ex/db";
import { cookies } from "next/headers";
import { getCurrentUser } from "./auth";
import { GUEST_COOKIE } from "./auth-core";
import { withDbDeadline } from "./db-guard";

export const GUEST_FREE_LIMIT = 3;

export interface Actor {
  userId: number;
  isGuest: boolean;
  /** null для гостя без cookies — гость ещё не создан. */
  guestToken: string | null;
}

const ANONYMOUS_ACTOR: Actor = { userId: 0, isGuest: true, guestToken: null };

/** Возвращает текущего актора: залогиненного пользователя или гостя.
 * Запросы к Prisma обёрнуты в withDbDeadline: без БД быстрый fallback. */
export async function getActor(): Promise<Actor> {
  const user = await getCurrentUser();
  if (user) return { userId: user.id, isGuest: false, guestToken: null };

  const store = await cookies();
  const token = store.get(GUEST_COOKIE)?.value;
  if (!token) return ANONYMOUS_ACTOR;

  const guest = await withDbDeadline(
    () => prisma.user.findUnique({ where: { guestToken: token }, select: { id: true, isGuest: true } }),
    () => null,
  );
  if (!guest || !guest.isGuest) return ANONYMOUS_ACTOR;
  return { userId: guest.id, isGuest: true, guestToken: token };
}

/** Ленивое создание гостевого пользователя и cookie. Возвращает обновлённого актора. */
export async function ensureGuest(): Promise<Actor> {
  const existing = await getActor();
  if (existing.userId) return existing;

  const token = randomUUID();
  // email уникален по схеме — используем служебный адрес, не показываемый публично.
  const guest = await withDbDeadline(
    () => prisma.user.create({
      data: {
        nick: `guest_${token.slice(0, 8)}`,
        email: `guest-${token}@php-ex.local`,
        isGuest: true,
        guestToken: token,
      },
    }),
    () => null,
  );
  if (!guest) return ANONYMOUS_ACTOR;
  const store = await cookies();
  store.set(GUEST_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").protocol === "https:",
    path: "/",
    maxAge: 30 * 86_400,
  });
  return { userId: guest.id, isGuest: true, guestToken: token };
}

/** Сколько уникальных задач гость уже отправлял (не обязательно решил). */
export async function guestSolvedCount(guestId: number): Promise<number> {
  return withDbDeadline(
    () => prisma.taskProgress.count({ where: { userId: guestId, status: "solved" } }),
    () => 0,
  );
}

export async function guestAttemptedCount(guestId: number): Promise<number> {
  return withDbDeadline(
    () => prisma.submission.groupBy({ by: ["taskId"], where: { userId: guestId } }).then((rows) => rows.length),
    () => 0,
  );
}
