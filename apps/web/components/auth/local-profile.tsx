"use client";

import Link from "next/link";
import { LocalProfileSettings } from "@/components/auth/local-profile-settings";

/**
 * v2.0 (4): статический режим `/auth/register`. Вместо серверной регистрации —
 * настройка локального профиля: никнейм в localStorage + экспорт/импорт прогресса JSON.
 * Настройки вынесены в LocalProfileSettings и переиспользуются на /u/guest.
 */
export function LocalProfile() {
  return (
    <section className="nx-page nx-auth-page auth-page nx-local-profile" aria-label="Локальный профиль">
      <header className="nx-page-head">
        <h1 className="nx-page-title">Локальный профиль</h1>
        <p className="nx-page-lede">Статический демо-режим (GitHub Pages): без сервера. Никнейм и прогресс — в браузере (localStorage).</p>
        <p className="auth-back-home"><Link href="/">← На главную</Link></p>
      </header>
      <LocalProfileSettings />
    </section>
  );
}
