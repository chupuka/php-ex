import { NextResponse } from "next/server";
import { STATIC_TASKS } from "@/lib/static-catalog";

/** Метаданные одной задачи из статического справочника — без БД. */
export const dynamic = "force-static";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const id = Number((await context.params).id);
  const task = STATIC_TASKS.find((item) => item.id === id);
  if (!task) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(task, {
    headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
