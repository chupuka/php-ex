"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";
import { emailSchema, passwordSchema, nickSchema } from "@/lib/auth-validation";
import { NxShell } from "@/components/nx/nx-shell";

type Mode = "login" | "register" | "forgot" | "reset";

interface Props {
  mode: Mode;
  resetToken?: string;
}

/** Возврат только на локальный путь — защита от open redirect через ?next= (WHATWG URL-нормализация). */
function safeNext(value: string | null): string {
  if (!value) return "/tasks";
  try {
    return new URL(value, window.location.origin).origin === window.location.origin ? value : "/tasks";
  } catch {
    return "/tasks";
  }
}

/** Формы auth: labels + aria-describedby для ошибок, 'aria-invalid' после ввода. */
export function AuthForm({ mode, resetToken }: Props) {
  const router = useRouter();
  const [nick, setNick] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  /** Статический экспорт: ?token= доступен только в браузере. */
  const [urlToken, setUrlToken] = useState("");
  /** ?link=1 — подтверждение привязки GitHub после входа (читаем в клиенте, только UI-статус). */
  const [linkIntent, setLinkIntent] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setUrlToken(new URLSearchParams(window.location.search).get("token") ?? "");
    }
  }, []);

  useEffect(() => {
    setLinkIntent(Boolean(new URLSearchParams(window.location.search).get("link")));
  }, []);

  const validate = () => {
    const next: Record<string, string> = {};
    if (mode === "register") {
      const n = nickSchema.safeParse(nick);
      if (!n.success) next.nick = n.error.issues[0]?.message ?? "Некорректный ник";
    }
    if (mode !== "reset") {
      const e = emailSchema.safeParse(email);
      if (!e.success) next.email = "Введите корректный email";
    }
    if (mode === "login" || mode === "register" || mode === "reset") {
      const p = passwordSchema.safeParse(password);
      if (!p.success) next.password = mode === "login" ? "Введите пароль" : "Минимум 8 символов";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event?: React.SyntheticEvent) => {
    event?.preventDefault();
    setFormError("");
    setNotice("");
    if (!validate()) return;
    setBusy(true);
    try {
      const endpoints: Record<Mode, string> = {
        login: "/api/auth/login",
        register: "/api/auth/register",
        forgot: "/api/auth/request-reset",
        reset: "/api/auth/reset-password",
      };
      const payload =
        mode === "login" ? { email, password }
        : mode === "register" ? { nick, email, password }
        : mode === "forgot" ? { email }
        : { token: resetToken || urlToken, password };
      const response = await fetch(endpoints[mode], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) {
        setFormError(body.error?.message ?? "Не удалось выполнить запрос");
        return;
      }
      if (mode === "login" || mode === "register") {
        window.dispatchEvent(new Event("php-ex:auth-changed"));
        const search = new URLSearchParams(window.location.search);
        // Потребитель привязки вызывается только после успешной аутентификации:
        // сервер заново проверит пароль и подписанное приглашение из cookie.
        if (mode === "login" && linkIntent) {
          const linkResponse = await fetch("/api/auth/link", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password }),
          });
          const linkBody = (await linkResponse.json().catch(() => null)) as { error?: { message?: string } } | null;
          if (!linkResponse.ok) {
            setFormError(linkBody?.error?.message ?? "Не удалось привязать GitHub. Войдите через GitHub заново.");
            return;
          }
        }
        router.push(safeNext(search.get("next")));
        router.refresh();
      } else if (mode === "forgot") {
        setNotice(body.message ?? "Если аккаунт существует, письмо отправлено");
      } else {
        setNotice("Пароль обновлён. Войдите в аккаунт.");
      }
    } catch {
      setFormError("Ошибка сети. Повторите попытку.");
    } finally {
      setBusy(false);
    }
  };

  const titles: Record<Mode, string> = {
    login: "Вход",
    register: "Создание аккаунта",
    forgot: "Восстановление пароля",
    reset: "Новый пароль",
  };

  return (
    <NxShell>
      <section className="nx-page nx-auth-page auth-page" aria-label={titles[mode]}>
        <header className="nx-page-head">
          <span className="nx-page-kicker">PHP-EX · аккаунт</span>
          <h1 id="auth-title" className="nx-page-title">{titles[mode]}</h1>
          <p className="nx-page-lede">Прогресс и решения сохраняются в вашем профиле.</p>
          <p className="auth-back-home"><Link href="/">← На главную</Link></p>
        </header>
      <form className="auth-form nx-paper" onSubmit={(event) => void submit(event)} noValidate aria-labelledby="auth-title">

        {mode === "register" ? (
          <div className="field">
            <label htmlFor="nick">Никнейм</label>
            <input
              id="nick" name="nick" type="text" value={nick}
              autoComplete="username" autoCorrect="off" autoCapitalize="none" spellCheck={false}
              aria-invalid={errors.nick ? "true" : "false"}
              aria-describedby={errors.nick ? "nick-error" : undefined}
              onChange={(event) => { setNick(event.target.value); setErrors((e) => ({ ...e, nick: "" })); }}
            />
            {errors.nick ? <span id="nick-error" className="error-msg" role="alert">{errors.nick}</span> : null}
            <span className="hint">3–24 символа: латиница, цифры, дефис, подчёркивание.</span>
          </div>
        ) : null}

        {mode === "forgot" || mode === "login" || mode === "register" ? (
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email" name="email" type="email" value={email}
              autoComplete="email" autoCorrect="off" autoCapitalize="none" spellCheck={false}
              aria-invalid={errors.email ? "true" : "false"}
              aria-describedby={errors.email ? "email-error" : undefined}
              onChange={(event) => { setEmail(event.target.value); setErrors((e) => ({ ...e, email: "" })); }}
            />
            {errors.email ? <span id="email-error" className="error-msg" role="alert">{errors.email}</span> : null}
          </div>
        ) : null}

        {mode !== "forgot" ? (
          <div className="field">
            <label htmlFor="password">{mode === "reset" ? "Новый пароль" : "Пароль"}</label>
            <input
              id="password" name="password" type="password" value={password}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              aria-invalid={errors.password ? "true" : "false"}
              aria-describedby={errors.password ? "password-error" : undefined}
              onChange={(event) => { setPassword(event.target.value); setErrors((e) => ({ ...e, password: "" })); }}
            />
            {errors.password ? <span id="password-error" className="error-msg" role="alert">{errors.password}</span> : null}
            {mode !== "login" ? <span className="hint">Минимум 8 символов.</span> : null}
          </div>
        ) : null}

        {mode === "login" && linkIntent ? (
          <p className="form-notice" role="status">
            Подтверждение привязки GitHub: после входа аккаунт будет привязан к вашему профилю.
          </p>
        ) : null}
        {formError ? <p className="form-error" role="alert">{formError}</p> : null}
        {notice ? <p className="form-notice" role="status">{notice}</p> : null}

        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Отправка…" : mode === "login" ? "Войти" : mode === "register" ? "Создать аккаунт" : mode === "forgot" ? "Отправить ссылку" : "Сохранить пароль"}
        </button>

        <div className="auth-links">
          {mode === "login" ? (
            <>
              <Link href="/auth/register">Создать аккаунт</Link>
              <Link href="/auth/forgot">Забыли пароль?</Link>
            </>
          ) : mode === "register" ? (
            <Link href="/auth/login">Уже есть аккаунт — войти</Link>
          ) : (
            <Link href="/auth/login">Вернуться ко входу</Link>
          )}
        </div>
        {mode === "login" || mode === "register" ? <GitHubButton /> : null}
      </form>
      </section>
    </NxShell>
  );
}

function GitHubButton() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    fetch("/api/auth/github/enabled")
      .then((response) => response.json() as Promise<{ enabled: boolean }>)
      .then((body) => setEnabled(body.enabled))
      .catch(() => undefined);
  }, []);
  if (!enabled) return null;
  return (
    <a className="btn btn-outline github-btn" href="/api/auth/github">
      Войти через GitHub
    </a>
  );
}
