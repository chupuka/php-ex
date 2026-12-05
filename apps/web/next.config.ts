import path from "node:path";
import type { NextConfig } from "next";

// Статический экспорт нужен только для GitHub Pages. В `npm run dev` и обычном
// `npm run build` output остаётся undefined, иначе `force-dynamic` роуты /api/*
// падают с «cannot be used with output: export».
const staticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" || process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";
// basePath/assetPrefix нужны только для GitHub Pages. В dev они отключаются:
// иначе старый кэш страницы может запросить /_next/_next/static/... и получить 404.
const basePath = staticExport ? (process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, "") ?? "") : "";

const nextConfig: NextConfig = {
  output: staticExport ? "export" : undefined,
  assetPrefix: basePath || undefined,
  basePath: basePath || undefined,
  images: { unoptimized: true },
  trailingSlash: true, // GitHub Pages отдаёт /path/ как каталог с index.html
  skipTrailingSlashRedirect: true,
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  transpilePackages: ["@php-ex/shared", "@php-ex/db"],
  // Импорт иконок по имени: в dev не компилируем весь lucide-react на каждый роут.
  experimental: { optimizePackageImports: ["lucide-react"] },
  poweredByHeader: false,
  // Заголовки X-Frame-Options/CSP задаются в .github/workflows/static.yml
  // через GitHub Pages ( statically hosted头来不便 в next.config).
};

export default nextConfig;
