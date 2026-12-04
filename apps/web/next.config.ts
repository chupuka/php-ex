import path from "node:path";
import type { NextConfig } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, "") ?? "";

const nextConfig: NextConfig = {
  // GitHub Pages: полностью статический экспорт в папку out.
  output: "export",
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
