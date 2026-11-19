/**
 * GitHub OAuth env-gated (решение №4). Без обоих ключей провайдер выключен:
 * кнопка скрыта, email+пароль работает полностью. С ключами — стандартный
 * authorization-code flow; привязка к существующему email только по подтверждению.
 */
export const GITHUB_COOKIE = "php_ex_github_state";

export function githubEnabled(): boolean {
  return Boolean(process.env.GITHUB_ID && process.env.GITHUB_SECRET);
}

export function githubConfig() {
  const id = process.env.GITHUB_ID;
  const secret = process.env.GITHUB_SECRET;
  if (!id || !secret) return null;
  // Mock-провайдер только в dev (§0 T13): в проде всегда реальный github.com.
  const mockApi = process.env.GITHUB_API_URL;
  const useMock = process.env.NODE_ENV !== "production" &&
    (process.env.ENABLE_DEV_LOGIN === "1" || process.env.NODE_ENV === "development");
  const apiBase = useMock && mockApi ? mockApi : "https://api.github.com";
  const authorize = useMock ? `${apiBase}/login/oauth/authorize` : "https://github.com/login/oauth/authorize";
  const callback = `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/api/auth/github/callback`;
  return {
    id, secret, callback, apiBase,
    authorize,
    token: `${apiBase}/login/oauth/access_token`,
  };
}
