import "../styles/app-auth.css";

/**
 * v2.0 (4): route-группа `(auth)`. Изолированный лейаут `/auth/*` —
 * без общего сайдбара и шапки с метриками гостя (скрывается в AppShellFrame),
 * только центрированная glass-карточка формы + ссылка возврата на главную.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="auth-route-group">{children}</div>;
}
