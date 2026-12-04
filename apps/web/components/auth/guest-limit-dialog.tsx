"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Модалка гостевого лимита. Нативный <dialog> + showModal(): браузер даёт
 * focus-trap, Esc, возврат фокуса и inert страницы — ручной trap не нужен.
 */
export function GuestLimitDialog({
  open,
  guestUsed,
  guestLimit,
  onDismiss,
}: {
  open: boolean;
  guestUsed: number;
  guestLimit: number;
  onDismiss?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const registerHref = `/auth/register?next=${encodeURIComponent(pathname)}`;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="auth-dialog"
      aria-labelledby="guest-dialog-title"
      onClose={() => {
        // «Позже» ничего не разблокирует: 4-я задача остаётся недоступной,
        // но состояние сбрасывается, чтобы повторная отправка снова показала модалку.
        onDismiss?.();
      }}
    >
      <div className="auth-dialog-body">
        <h2 id="guest-dialog-title">Нужна регистрация</h2>
        <p className="meta">
          Решено {guestUsed} задачи бесплатно из {guestLimit}. Создайте аккаунт, чтобы сохранить прогресс и рейтинг.
        </p>
        <div className="auth-dialog-actions">
          <Link className="btn btn-primary" href={registerHref}>Создать аккаунт</Link>
          <Link className="btn btn-outline" href={`/auth/login?next=${encodeURIComponent(pathname)}`}>Войти</Link>
          <form method="dialog">
            <button type="submit" className="btn btn-ghost">Позже</button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
