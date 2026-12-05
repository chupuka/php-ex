"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * v2.0 (4): статический режим `/auth/register`. Вместо серверной регистрации —
 * настройка локального профиля: никнейм в localStorage + экспорт/импорт прогресса JSON.
 */
const NICK_KEY = "php-ex:offline:nick";
const PROGRESS_PREFIXES = ["php-ex:offline:", "draft:task:"];
const LOCAL_PROFILE_KEYS = [NICK_KEY];

function readNick(): string {
  if (typeof window === "undefined") return "";
  try { return window.localStorage.getItem(NICK_KEY) ?? ""; } catch { return ""; }
}

function collectProgress(): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  if (typeof window === "undefined") return out;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (PROGRESS_PREFIXES.some((p) => key.startsWith(p)) || LOCAL_PROFILE_KEYS.includes(key)) {
        out[key] = window.localStorage.getItem(key);
      }
    }
  } catch { /* приватный режим */ }
  return out;
}

export function LocalProfile() {
  const [nick, setNick] = useState("");
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => { setNick(readNick()); }, []);

  const saveNick = () => {
    try {
      window.localStorage.setItem(NICK_KEY, nick.trim() || "guest");
      setSaved(true);
      setMessage("Локальный профиль сохранён.");
      window.dispatchEvent(new Event("php-ex:auth-changed"));
    } catch { setMessage("Не удалось сохранить."); }
  };

  const exportProgress = () => {
    try {
      const blob = new Blob([JSON.stringify({ app: "php-ex", version: 2, progress: collectProgress() }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `php-ex-progress-${nick.trim() || "guest"}.json`; a.click();
      URL.revokeObjectURL(url);
      setMessage("Прогресс экспортирован в JSON.");
    } catch { setMessage("Не удалось экспортировать."); }
  };

  const importProgress = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text) as { progress?: Record<string, string | null> };
      const progress = data.progress ?? {};
      for (const [key, value] of Object.entries(progress)) {
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, value);
      }
      setNick(readNick());
      setMessage("Прогресс импортирован.");
      window.dispatchEvent(new Event("php-ex:auth-changed"));
    } catch { setMessage("Не удалось импортировать JSON."); }
  };

  return (
    <section className="nx-page nx-auth-page auth-page nx-local-profile" aria-label="Локальный профиль">
      <header className="nx-page-head">
        <h1 className="nx-page-title">Локальный профиль</h1>
        <p className="nx-page-lede">Статический демо-режим (GitHub Pages): без сервера. Никнейм и прогресс — в браузере (localStorage).</p>
        <p className="auth-back-home"><Link href="/">← На главную</Link></p>
      </header>

      <form className="auth-form nx-paper nx-local-card" onSubmit={(e) => { e.preventDefault(); saveNick(); }} noValidate>
        <div className="nx-local-section">
          <div className="field">
            <label htmlFor="local-nick">Никнейм</label>
            <input id="local-nick" type="text" value={nick} onChange={(e) => { setNick(e.target.value); setSaved(false); }} placeholder="guest" autoComplete="nickname" maxLength={40} />
          </div>
          <button className="btn-primary nx-local-save" type="submit">Сохранить локальный профиль</button>
          {saved ? <p className="form-notice" role="status">Сохранено</p> : null}
        </div>

        <div className="nx-local-divider" aria-hidden="true" />

        <div className="nx-local-section local-progress-actions">
          <h2>Прогресс</h2>
          <p className="nx-hint">Решения, теория и черновики. Экспорт/импорт JSON.</p>
          <div className="nx-editor-actions nx-local-actions">
            <button type="button" className="nx-btn nx-local-secondary" onClick={exportProgress}>Экспорт прогресса</button>
            <button type="button" className="nx-btn nx-local-secondary" onClick={() => fileRef.current?.click()}>Импорт прогресса</button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importProgress(f); e.target.value = ""; }} />
          {message ? <p className="form-notice" role="status" aria-live="polite">{message}</p> : null}
          <p className="nx-aside-rule"><Link href="/u/guest">Открыть профиль →</Link></p>
        </div>
      </form>
    </section>
  );
}
