import { hash, verify } from "@node-rs/argon2";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { prisma } from "@php-ex/db";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "./session-cookie";
import { withDbDeadline } from "./db-guard";

export { SESSION_COOKIE } from "./session-cookie";
export const GUEST_COOKIE = "php_ex_guest";
export const SESSION_TTL = 7 * 86_400;

/** argon2id, §10. Параметры OWASP: m=19 MiB, t=2, p=1. */
export function hashPassword(password: string): Promise<string> {
  return hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyPassword(stored: string | null, password: string): Promise<boolean> {
  if (!stored) return false;
  try {
    return await verify(stored, password);
  } catch {
    return false;
  }
}

export function makeToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function createSession(userId: number) {
  const token = randomUUID();
  await withDbDeadline(
    () => prisma.session.create({
      data: { token, userId, expiresAt: new Date(Date.now() + SESSION_TTL * 1000) },
    }),
    () => null,
  );
  return token;
}

/** Устанавливает сессию в cookie с едиными флагами. */
export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").protocol === "https:",
    path: "/",
    maxAge: SESSION_TTL,
  });
}

export function sessionCookieMaxAge() {
  return SESSION_TTL;
}

/** dev-login доступен только в development и только при явном флаге. */
export function devLoginEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.ENABLE_DEV_LOGIN === "1";
}

export function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
