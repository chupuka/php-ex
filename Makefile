install:
	npm install

dev:
	npm run dev

build:
	npm run build

migrate:
	npx prisma migrate deploy --schema packages/db/prisma/schema.prisma

seed:
	npm run seed

content-check:
	npm run content:check

judge-image:
	docker build -f apps/judge/Dockerfile.runner -t php-ex-runner:8.6 apps/judge

judge-test:
	npm run judge:test

worker:
	npm run worker

up:
	docker compose up --build

api-smoke:
	npx tsx scripts/api-smoke.ts

catalog-smoke:
	npx tsx scripts/catalog-smoke.ts

theory-smoke:
	npx tsx scripts/theory-smoke.ts

sandbox-smoke:
	npx tsx scripts/sandbox-smoke.ts

rating-smoke:
	npx tsx scripts/rating-smoke.ts

hints-smoke:
	npx tsx scripts/hints-smoke.ts

streak-smoke:
	npx tsx scripts/streak-smoke.ts

sound-test:
	npm run sound:test

track-smoke:
	npm run track:smoke

auth-smoke:
	npm run auth:smoke

guest-smoke:
	npm run guest:smoke

oauth-smoke:
	npm run oauth:smoke

auth-a11y:
	npm run auth:a11y

responsive-smoke:
	npm run responsive:smoke

keyboard-smoke:
	npm run keyboard:smoke

a11y-audit:
	npm run a11y:audit

contrast-report:
	npm run contrast:report

e2e:
	npm run e2e

setup:
	npm install
	docker compose up -d
	npx prisma migrate deploy --schema packages/db/prisma/schema.prisma
	npm run seed
	make judge-image
