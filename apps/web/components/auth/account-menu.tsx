"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Индикатор аккаунта в хедере: ник и выход после входа, ссылки вход/регистрация для гостя. */
export function AccountMenu() {
  const [nick, setNick] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() as Promise<{ nick: string }> : null))
      .then((body) => setNick(body?.nick ?? null))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.dispatchEvent(new Event("php-ex:auth-changed"));
    window.location.href = "/";
  };

  if (loading) return null;
  return (
    <div className="account-menu">
      {nick ? (
        <>
          <Link className="account-nick" href={`/u/${nick}`}>{nick}</Link>
          <button type="button" className="btn btn-ghost" onClick={logout}>Выйти</button>
        </>
      ) : (
        <>
          <Link className="btn btn-ghost" href="/auth/login">Войти</Link>
          <Link className="btn btn-outline" href="/auth/register">Регистрация</Link>
        </>
      )}
    </div>
  );
}
