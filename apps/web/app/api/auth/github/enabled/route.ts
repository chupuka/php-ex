import { NextResponse } from "next/server";
import { githubEnabled } from "@/lib/github";

/** Флаг доступности провайдера — по нему кнопка GitHub скрывается без ключей. */
export async function GET() {
  return NextResponse.json({ enabled: githubEnabled() });
}
