import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, originAllowed } from "@/lib/csrf";
import { allow } from "@/lib/rate-limit";
import { runSandbox } from "@/lib/sandbox";

export async function POST(request: Request) {
  if (!originAllowed(request)) return forbidden();
  const user = await getCurrentUser();
  const key = user ? `u:${user.id}` : `ip:${request.headers.get("x-forwarded-for") ?? "local"}`;
  if (!(await allow("sandbox", key, 20))) {
    return NextResponse.json({ error: { code: "RATE_LIMIT", message: "Слишком много запусков" } }, { status: 429 });
  }

  const parsed = z.object({ code: z.string().min(1).max(20_000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный код" } }, { status: 400 });
  }

  const result = await runSandbox(parsed.data.code);
  return NextResponse.json(result);
}
