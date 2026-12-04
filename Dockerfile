FROM node:22-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# docker CLI + buildx: sandbox (apps/web/lib/sandbox.ts) и judge (apps/judge/src/runner.ts)
# собирают образ php-ex-runner:8.6 через host-daemon — в compose монтируется
# /var/run/docker.sock в сервисы web и worker.
# SECURITY TRADEOFF: доступ к Docker-сокету = root-эквивалент на хосте. Это допустимо
# ТОЛЬКО в локальном dev-compose; для прода judge выносить на отдельный сервис/хост,
# а web не давать доступа к daemon. Контейнеры песочницы от этого не слабее:
# NetworkMode none, ReadonlyRootfs, CapDrop ALL, no-new-privileges, seccomp сохранены.
RUN apk add --no-cache docker-cli docker-cli-buildx

COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/judge/package.json apps/judge/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx prisma generate --schema packages/db/prisma/schema.prisma
CMD ["npm", "run", "dev"]
