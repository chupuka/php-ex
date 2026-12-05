import { cookies } from "next/headers";
import { prisma } from "@php-ex/db";
import { withDbDeadline } from "./db-guard";
import { SESSION_COOKIE } from "./session-cookie";

export { SESSION_COOKIE };

/** Cookie-сессия из БД. Полноценный Auth.js подключается в T12.
 * Запрос к Prisma обёрнут в withDbDeadline: без БД быстрый fallback = гость. */
export async function getCurrentUser() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await withDbDeadline(
    () => prisma.session.findUnique({ where: { token }, include: { user: true } }),
    () => null,
  );
  if (!session || session.expiresAt.getTime() < Date.now() || session.user.isGuest) return null;
  return session.user;
}
