/** Origin-check для всех мутаций (cookie-session). */
export function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const expected = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").host;
  try {
    return new URL(origin).host === expected;
  } catch {
    return false;
  }
}

export const forbidden = () =>
  new Response(JSON.stringify({ error: { code: "CSRF", message: "Недопустимый Origin" } }), {
    status: 403,
    headers: { "Content-Type": "application/json" },
  });
