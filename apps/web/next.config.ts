import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  transpilePackages: ["@php-ex/shared", "@php-ex/db"],
  poweredByHeader: false,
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
