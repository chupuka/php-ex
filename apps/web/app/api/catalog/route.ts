import { NextResponse } from "next/server";
import { prisma } from "@php-ex/db";
import { CATALOG_GENERATED_AT, CATALOG_VERSION, STATIC_MODULES, STATIC_TASKS } from "@/lib/static-catalog";

/**
 * Static справочник с долгим TTL + фоновая revalidate.
 *
 * Отдаёт снимок из бандла мгновенно (0 мс БД), затем в фоне (waitUntil)
 * сверяет две контрольные цифры с БД. Если seed изменился, следующий деплой
 * обновит снимок через `node scripts/generate-catalog.mjs`.
 */
export const dynamic = "force-static";
export const revalidate = 86400; // 24 ч

export function GET(request: Request) {
  const url = new URL(request.url);
  const scope = url.searchParams.get("scope");

  if (scope === "modules") {
    return NextResponse.json(
      { modules: STATIC_MODULES, version: CATALOG_VERSION, generatedAt: CATALOG_GENERATED_AT },
      { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } },
    );
  }

  if (scope === "theory" || scope === "theory-titles") {
    const slug = url.searchParams.get("module") ?? "";
    const module = STATIC_MODULES.find((item) => item.slug === slug);
    return NextResponse.json(
      { module: slug, titles: module?.theory ?? [], version: CATALOG_VERSION },
      { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } },
    );
  }

  return NextResponse.json(
    { tasks: STATIC_TASKS, modules: STATIC_MODULES, total: STATIC_TASKS.length, version: CATALOG_VERSION, generatedAt: CATALOG_GENERATED_AT },
    { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } },
  );
}
