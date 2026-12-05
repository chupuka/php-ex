import path from "node:path";
import type { NextConfig } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, "") ?? "";
// Статический экспорт нужен только для GitHub Pages. В `npm run dev` и обычном
// `npm run build` output остаётся undefined, иначе `force-dynamic` роуты /api/*
// падают с «cannot be used with output: export».
const staticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" || process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

const nextConfig: NextConfig = {
  output: staticExport ? "export" : undefined,
  assetPrefix: basePath || undefined,
  basePath: basePath || undefined,
  images: { unoptimized: true },
  trailingSlash: true, // GitHub Pages отдаёт /path/ как каталог с index.html
  skipTrailingSlashRedirect: true,
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  transpilePackages: ["@php-ex/shared", "@php-ex/db"],
  poweredByHeader: false,
  // Заголовки X-Frame-Options/CSP задаются в .github/workflows/static.yml
  // через GitHub Pages ( statically hosted头来不便 в next.config).
  webpack: (config) => {
    // Опциональные peer-зависимости bullmq/dockerode не используются в раннере —
    // заглушаем, чтобы убрать шумные предупреждения сборки.
    config.resolve.alias = {
      ...config.resolve.alias,
      "@valkey/valkey-glide": false,
      "cpu-features": false,
      "./crypto/build/Release/sshcrypto.node": false,
    };
    return config;
  },
};

export default nextConfig;
