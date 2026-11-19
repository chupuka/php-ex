/** Единые флаги сессионной cookie: HttpOnly, SameSite=Lax, Secure в проде. */
export const SESSION_COOKIE = "php_ex_session";

export function sessionCookieOptions(maxAge?: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    // Secure включается для https-деплоя; локальный http не должен терять cookie.
    secure: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").protocol === "https:",
    path: "/",
    ...(maxAge ? { maxAge } : {}),
  };
}
