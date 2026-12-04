"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/**
 * Привязка GitHub к существующему email — только явным подтверждением входа.
 * Provider id через URL не передаётся: приглашение живёт в подписанной HttpOnly
 * cookie, которую выдаёт /api/auth/github/callback. Email из query — только для
 * показа, потребитель его не доверяет; без него — безопасный fallback.
 */
export function LinkContent() {
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  return (
    <div className="auth-shell">
      <div className="auth-form card card-pad">
        <h1 className="auth-title">Подтвердите привязку</h1>
        {email ? (
          <>
            <p className="meta">
              GitHub-аккаунт хочет войти под email {email}. Войдите с паролем, чтобы подтвердить привязку —
              автоматическое слияние отключено.
            </p>
            <Link className="btn btn-primary" href="/auth/login?link=1">Войти и подтвердить</Link>
          </>
        ) : (
          <>
            <p className="meta">
              Приглашение на привязку не найдено или истекло. Войдите через GitHub ещё раз — после конфликта
              email появится подтверждение.
            </p>
            <Link className="btn btn-outline" href="/auth/login">Ко входу</Link>
          </>
        )}
      </div>
    </div>
  );
}
