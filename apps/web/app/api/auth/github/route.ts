import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { GITHUB_COOKIE, githubConfig } from "@/lib/github";

/** Старт OAuth: state в cookie, редирект на провайдера. При отсутствии ключей — 404. */
export async function GET() {
  const config = githubConfig();
  if (!config) return NextResponse.json({ error: { code: "NOT_FOUND", message: "GitHub недоступен" } }, { status: 404 });

  const state = randomBytes(24).toString("base64url");
  const url = new URL(config.authorize);
  url.searchParams.set("client_id", config.id);
  url.searchParams.set("redirect_uri", config.callback);
  url.searchParams.set("scope", "read:user user:email");
  url.searchParams.set("state", state);

  const response = NextResponse.redirect(url);
  response.cookies.set(GITHUB_COOKIE, state, {
    httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", path: "/", maxAge: 600,
  });
  return response;
}
