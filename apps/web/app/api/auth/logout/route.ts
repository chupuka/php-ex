import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { GUEST_COOKIE, SESSION_COOKIE } from "@/lib/auth-core";
import { forbidden, originAllowed } from "@/lib/csrf";
import { withDbDeadline } from "@/lib/db-guard";

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const user = await getCurrentUser();
  if (user) {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (token) await withDbDeadline(() => prisma.session.deleteMany({ where: { token } }), () => null);
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(GUEST_COOKIE);
  return response;
}
