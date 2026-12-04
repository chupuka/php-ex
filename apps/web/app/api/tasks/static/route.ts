import { NextResponse } from "next/server";
import { STATIC_TASKS, STATIC_MODULES } from "@/lib/static-catalog";

/**
 * Статический список задач для личного прогресса: клиент берёт структуру
 * отсюда, а statuses — с лёгкого /api/me/progress. Никакой БД для справочника.
 */
export const dynamic = "force-static";

export function GET() {
  return NextResponse.json(
    { tasks: STATIC_TASKS, modules: STATIC_MODULES, total: STATIC_TASKS.length },
    { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } },
  );
}
