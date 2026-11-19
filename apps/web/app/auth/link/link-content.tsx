"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/** Привязка GitHub к существующему email — только явным подтверждением входа. */
export function LinkContent() {
  const params = useSearchParams();
  const providerId = params.get("provider_id") ?? "";
  const email = params.get("email") ?? "";
  return (
    <div className="auth-shell">
      <div className="auth-form card card-pad">
        <h1 className="auth-title">Подтвердите привязку</h1>
        <p className="meta">
          GitHub-аккаунт хочет войти под email {email}. Войдите с паролем, чтобы подтвердить привязку — автоматическое слияние отключено.
        </p>
        <Link className="btn btn-primary" href={`/auth/login?link=${encodeURIComponent(providerId)}`}>Войти и подтвердить</Link>
      </div>
    </div>
  );
}
