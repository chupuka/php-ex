"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Настройки локального профиля в STATIC_DEMO: никнейм + экспорт/импорт JSON.
 * Используется и на /auth/register, и прямо в профиле /u/guest.
 */
const NICK_KEY = "php-ex:offline:nick";
const PROGRESS_PREFIXES = ["php-ex:offline:", "draft:task:"];
const LOCAL_PROFILE_KEYS = [NICK_KEY];

export function readNick(): string {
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
      if (PROGRESS_PREFIXES.some((prefix) => key.startsWith(prefix)) || LOCAL_PROFILE_KEYS.includes(key)) {
        out[key] = window.localStorage.getItem(key);
      }
    }
  } catch { /* приватный режим */ }
  return out;
}

export function LocalProfileSettings({ compact = false }: { compact?: boolean }) {
  const [nick, setNick] = useState("");
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => { setNick(readNick()); }, []);

  const notify = () => window.dispatchEvent(new Event("php-ex:auth-changed"));

  const saveNick = () => {
    try {
      window.localStorage.setItem(NICK_KEY, nick.trim() || "guest");
      setSaved(true);
      setMessage("Локальный профиль сохранён.");
      notify();
    } catch { setMessage("Не удалось сохранить."); }
  };

  const exportProgress = () => {
    try {
      const blob = new Blob([JSON.stringify({ app: "php-ex", version: 2, progress: collectProgress() }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `php-ex-progress-${nick.trim() || "guest"}.json`;
      anchor.click();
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
      notify();
    } catch { setMessage("Не удалось импортировать JSON."); }
  };

  return (
    <form className={`nx-paper nx-local-card${compact ? " nx-local-card--compact" : ""}`} onSubmit={(event) => { event.preventDefault(); saveNick(); }} noValidate>
      <div className="nx-local-section">
        <div className="field">
          <label htmlFor={compact ? "profile-nick" : "local-nick"}>Никнейм</label>
          <input
            id={compact ? "profile-nick" : "local-nick"}
            type="text"
            value={nick}
            onChange={(event) => { setNick(event.target.value); setSaved(false); }}
            placeholder="guest"
            autoComplete="nickname"
            maxLength={40}
          />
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
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => { const file = event.target.files?.[0]; if (file) void importProgress(file); event.target.value = ""; }}
        />
        {message ? <p className="form-notice" role="status" aria-live="polite">{message}</p> : null}
        {!compact ? <p className="nx-aside-rule"><Link href="/u/guest">Открыть профиль →</Link></p> : null}
      </div>
    </form>
  );
}
