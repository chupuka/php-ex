import { createHmac, randomUUID } from "node:crypto";
import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { createSession, sessionCookieMaxAge } from "@/lib/auth-core";
import { nickSchema } from "@/lib/auth-validation";
import { GITHUB_COOKIE, githubConfig } from "@/lib/github";
import { withDbDeadline } from "@/lib/db-guard";

/** РџСЂРёРіР»Р°С€РµРЅРёРµ РЅР° РїСЂРёРІСЏР·РєСѓ: РїРѕРґРїРёСЃР°РЅРЅР°СЏ HttpOnly cookie РІРјРµСЃС‚Рѕ provider_id РІ URL.
 *  Р¤РѕСЂРјР°С‚ Рё РєР»СЋС‡ СЃРѕРІРїР°РґР°СЋС‚ СЃ apps/web/app/api/auth/link/route.ts. */
const LINK_COOKIE = "php_ex_link_pending";
const LINK_TTL_SECONDS = 600;

function signPendingLink(pid: string, email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ pid, email, exp: Math.floor(Date.now() / 1000) + LINK_TTL_SECONDS }),
  ).toString("base64url");
  const mac = createHmac("sha256", `php-ex:link:${process.env.GITHUB_SECRET ?? ""}`).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

const profileSchema = z.object({
  id: z.number().int().positive(),
  login: z.string().min(1),
  email: z.string().email().nullable().optional(),
});

/** РћР±РјРµРЅ РєРѕРґР° РЅР° С‚РѕРєРµРЅ Рё РїРѕР»СѓС‡РµРЅРёРµ РїСЂРѕС„РёР»СЏ. API-Р±Р°Р·Р° РїРµСЂРµРѕРїСЂРµРґРµР»СЏРµС‚СЃСЏ РІ smoke. */
async function fetchProfile(code: string, config: NonNullable<ReturnType<typeof githubConfig>>) {
  const tokenResponse = await fetch(config.token, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: config.id, client_secret: config.secret, code }),
  });
  if (!tokenResponse.ok) return null;
  const tokenBody = (await tokenResponse.json()) as { access_token?: string };
  if (!tokenBody.access_token) return null;

  const userResponse = await fetch(`${config.apiBase}/user`, {
    headers: { Authorization: `Bearer ${tokenBody.access_token}`, Accept: "application/json" },
  });
  if (!userResponse.ok) return null;
  return profileSchema.safeParse(await userResponse.json()).data ?? null;
}

export async function GET(request: Request) {
  const config = githubConfig();
  if (!config) return NextResponse.json({ error: { code: "NOT_FOUND", message: "GitHub РЅРµРґРѕСЃС‚СѓРїРµРЅ" } }, { status: 404 });

  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const store = await cookies();
  const expected = store.get(GITHUB_COOKIE)?.value;
  if (!code || !state || !expected || state !== expected) {
    return NextResponse.json({ error: { code: "BAD_STATE", message: "РќРµРІРµСЂРЅС‹Р№ state OAuth" } }, { status: 400 });
  }

  const profile = await fetchProfile(code, config);
  if (!profile) {
    return NextResponse.json({ error: { code: "OAUTH_FAILED", message: "РќРµ СѓРґР°Р»РѕСЃСЊ РїРѕР»СѓС‡РёС‚СЊ РїСЂРѕС„РёР»СЊ GitHub" } }, { status: 400 });
  }

  const providerId = String(profile.id);
  const linked = await withDbDeadline(() => prisma.user.findUnique({ where: { oauthGithubId: providerId } }), () => null);
  if (linked && !linked.isGuest) {
    const token = await createSession(linked.id);
    const response = NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/track`);
    response.cookies.set("php_ex_session", token, {
      httpOnly: true, sameSite: "lax", secure: config.callback.startsWith("https"), path: "/", maxAge: sessionCookieMaxAge(),
    });
    response.cookies.delete(GITHUB_COOKIE);
    return response;
  }

  // Email Р·Р°РЅСЏС‚ РґСЂСѓРіРёРј Р°РєРєР°СѓРЅС‚РѕРј вЂ” Р°РІС‚РѕСЃР»РёСЏРЅРёРµ Р·Р°РїСЂРµС‰РµРЅРѕ, С‚СЂРµР±СѓРµС‚СЃСЏ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёРµ.
  if (profile.email) {
    const profileEmail = profile.email;
    const byEmail = await withDbDeadline(() => prisma.user.findUnique({ where: { email: profileEmail } }), () => null);
    if (byEmail && !byEmail.isGuest && byEmail.oauthGithubId !== providerId) {
      const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
      const response = NextResponse.redirect(`${base}/auth/link?email=${encodeURIComponent(profile.email)}`);
      // РџРѕРґС‚РІРµСЂР¶РґРµРЅРёРµ Р¶РёРІС‘С‚ РІ РїРѕРґРїРёСЃР°РЅРЅРѕР№ cookie: РїРѕРґРґРµР»Р°С‚СЊ provider_id РЅРµР»СЊР·СЏ,
      // РїРѕС‚СЂРµР±РёС‚РµР»СЊ РїСЂРѕРІРµСЂРёС‚ СЃРµСЃСЃРёСЋ + РїР°СЂРѕР»СЊ + email + Р·Р°РЅСЏС‚РѕСЃС‚СЊ РїСЂРёРІСЏР·РєРё.
      response.cookies.set(LINK_COOKIE, signPendingLink(providerId, profile.email), {
        httpOnly: true, sameSite: "lax", secure: config.callback.startsWith("https"), path: "/", maxAge: LINK_TTL_SECONDS,
      });
      response.cookies.delete(GITHUB_COOKIE);
      return response;
    }
  }

  // РќРѕРІС‹Р№ Р°РєРєР°СѓРЅС‚: РЅРёРє РёР· login, РїСЂРё РєРѕР»Р»РёР·РёРё РґРѕР±Р°РІР»СЏРµРј СЃСѓС„С„РёРєСЃ.
  let nick = nickSchema.safeParse(profile.login.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 24))?.data ?? `gh_${providerId}`;
  if (nick.length < 3) nick = `gh_${providerId}`;
  while (await withDbDeadline(() => prisma.user.findUnique({ where: { nick }, select: { id: true } }), () => null)) {
    nick = `${nick.slice(0, 18)}_${randomUUID().slice(0, 4)}`;
  }
  const user = await withDbDeadline(
    () => prisma.user.create({
      data: {
        nick,
        email: profile.email ?? `github-${providerId}@php-ex.local`,
        oauthGithubId: providerId,
        emailVerified: new Date(),
      },
    }),
    () => null,
  );
  if (!user) return NextResponse.json({ error: { code: "SERVICE_UNAVAILABLE", message: "База данных недоступна" } }, { status: 503 });
  const token = await createSession(user.id);
  const response = NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/track`);
  response.cookies.set("php_ex_session", token, {
    httpOnly: true, sameSite: "lax", secure: config.callback.startsWith("https"), path: "/", maxAge: sessionCookieMaxAge(),
  });
  response.cookies.delete(GITHUB_COOKIE);
  return response;
}
