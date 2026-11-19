import { cookies } from "next/headers";
import { prisma } from "@php-ex/db";
import { SESSION_COOKIE } from "./session-cookie";

export { SESSION_COOKIE };

/** Cookie-сессия из БД. Полноценный Auth.js подключается в T12. */
export async function getCurrentUser() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { token }, include: { user: true } });
  if (!session || session.expiresAt.getTime() < Date.now() || session.user.isGuest) return null;
  return session.user;
}
