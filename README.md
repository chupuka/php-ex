# PHP-EX — блок обучения PHP в портале CodeEx

Реализация PRD `PRD_PHP-EX_Bortnikov_v1.0.md` с патчем визуала v1.1. Стек: Next.js 15, Prisma/PostgreSQL, Redis/BullMQ, Docker-раннер PHP 8.6.

## Быстрый старт

```sh
npm install
cp .env.example .env
docker compose up -d postgres redis
npx prisma migrate deploy --schema packages/db/prisma/schema.prisma
npm run seed
make judge-image
npm run worker       # отдельный терминал
npm run dev          # отдельный терминал
```

Порт PostgreSQL на хосте — **55432** (5432 занят локальным postgres). Внутри compose-сети сервис доступен как `postgres:5432`.

## Архитектура

```
Браузер (Next.js 15, React 19) → API (Zod + Origin-check + cookie/argon2id)
  → PostgreSQL/Prisma → Redis/BullMQ → judge worker → Docker php-ex-runner:8.6
  → вердикт (SSE + polling) → UI + rating_event + стрик UTC
```

Источник контента — `packages/db/prisma/seed/*`; PRD Markdown — спецификация, HTML — только визуальный референс. E2E (`e2e/*.spec.ts`) идёт через реальный браузер, judge, PostgreSQL, Redis и mailpit.

## CI/CD

- `ci.yml` (push/PR): `tsc --noEmit`, `content:check`, `build`, `judge:test:all`, все smoke/a11y-скрипты, Playwright e2e (retry 0); runner собирается в CI, сервисы postgres/redis/mailpit; артефакты screenshots/playwright-report.
- `nightly.yml` (cron `17 3 * * *` + dispatch): `content:check` + 300 эталонов, digest `php:8.6-cli-alpine`; падение создаёт issue `deploy-blocked` и блокирует деплой.

## E2E и контент

`npx playwright test --reporter=list` — 7 сценариев (§15, гость, подсказка, черновик, CE/TLE, теория, мобильный 375×667), retry 0, реальный judge. Эталоны для e2e — `e2e/fixtures.ts` (API решений открывается только после AC). `oauth-smoke` запускать после e2e: он поднимает `next dev` и перезаписывает `.next`.

100 задач / 600 тестов / 200 подсказок / 300 эталонов; 8 модулей; 100 экранов теории. PHP 8.6.0: `clamp` (M3), `Time\Duration` (M6), `Direction` (M6), readonly-defaults (M6), pack/unpack (M7); `clone($obj, ['prop' => value])` работает в методе readonly-класса (задача 33); из глобальной области — `Cannot modify protected(set) readonly property ... from global scope`. Pipe `|>` доступен (M3).

## Визуал v2.0 и a11y

**v2.0 glassmorphism.** База `#08090D` + `<AmbientBackground />` (2–3 плавно переливающихся радиальных градиента циан/индиго, opacity 0.08–0.12, `filter: blur(120px)`, отключается при `prefers-reduced-motion`). Карточки `rgba(255,255,255,0.03)`, `backdrop-filter: blur(12px)`, `1px solid rgba(255,255,255,0.08)`, `inset 0 1px 0 rgba(255,255,255,0.08)`. `<SpotlightCard>` подсвечивает рамку/фон курсором (`--mouse-x/--mouse-y`). Навигация: единый раздел «Курс» `/tasks` (`Граф модулей` | `Список всех задач`, `/track` → redirect `/tasks`); 4 пункта `Главная/Курс/Теория/Рейтинг` + `Ctrl+K` + звук. `Теория (M{n})` на странице задачи. Каскад тестов `60ms`. `active:scale(0.98)`. Циан строго `:focus-visible`. Клавиатура WCAG 2.1 AA; `npm run contrast:report` (≥4.5:1), `a11y:audit`, `keyboard:smoke`, `responsive:smoke`. Ключевые тач-цели ≥44×44 px (узлы курса, Проверить/Сброс, drawer, prev/next, sound toggle, табы); вторичные ≥24 px.

Скриншоты: `screenshots/` (не коммитится).

Ограничения MVP: FR-8 (группы) и M8 вне MVP; в проде нужен реальный SMTP (dev — mailpit).

## Проверки:

```sh
npm run content:check        # 100 задач × 6 тестов × 2 подсказки × 3 эталона
npm run judge:test           # смоуки: AC / WA / CE / RE / TLE
npx tsx apps/judge/src/selftest.ts --all  # все 300 эталонов → AC
npx tsx scripts/api-smoke.ts       # POST → verdict → рейтинг (11 проверок)
npx tsx scripts/rating-smoke.ts    # рейтинг, «уже решено», строка «вы» вне топ-50
npx tsx scripts/hints-smoke.ts     # подсказки, минусы, double-click
npx tsx scripts/streak-smoke.ts    # стрик с подменой дат
npx tsx scripts/catalog-smoke.ts   # фильтры, сортировка, статусы, solved_percent
npx tsx scripts/theory-smoke.ts    # 100 примеров теории → exit 0 и непустой stdout
npx tsx scripts/sandbox-smoke.ts   # CE и TLE через /api/sandbox
npm run sound:test                 # звуковой менеджер: 7 проверок (unit)
npm run track:smoke                # карта модулей, статусы, сайдбар, лендинг (14 проверок)
npm run auth:smoke                 # регистрация, вход/выход,argon2id, сброс через mailpit, rate limit (18)
npm run guest:smoke                # гостевой лимит 3 задачи, блок 4-й, перенос AC, идемпотентность (20)
npm run oauth:smoke                # GitHub с mock-провайдером, dev-login gating (8)
npm run auth:a11y                  # labels, autocomplete, нативный dialog, без эмодзи (13)
npm run responsive:smoke           # 6 ширин × 8 экранов, тач-цели, зум 200%, мобильный сценарий, скриншоты
npm run keyboard:smoke             # полный цикл без мыши, skip-link, Monaco Ctrl+M, focus-visible
npm run a11y:audit                 # axe-core: 0 critical/serious на 9 экранах
npm run contrast:report            # контраст токенов ≥4.5:1 (текст) / ≥3:1 (UI)
```

## Теория

8 модулей: 100 экранов теории (M0 — 11, M1/M2/M3/M4/M5 — по 12, M6 — 16, M7 — 13) в `theory_screens`; прогресс — в `theory_progress`. `/learn/[module]` сохраняет просмотр через 1 с или по кнопке «Далее». `/api/sandbox` запускает пример в том же контейнере, что и judge (default seccomp, `network=none`, `read-only`, tmpfs, 128 МБ, 2 с, user 65534), без тестов и рейтинга; вывод ограничен 16 КБ, лимит 20 запусков/мин. `PaperSketch` грузит rough.js через lazy import; при недоступности библиотеки остаётся статичный SVG (`?no_rough=1` — тестовый переключатель fallback).

## Карта модулей и лендинг

`/track` — навигация и прогресс, не жёсткий гейт: все задачи доступны, иконка lock означает «не пройден», а не запрет. Статусы модулей из `task_progress`: `solved` (все задачи с AC), `current` (первый модуль с нерешёнными задачами), `ahead` (остальные); подсветка текущего статичная, без пульсации. Сайдбар: решено N/100, рейтинг, стрик (lucide flame), место в `/rating`. Лендинг: hero — таблица задач, топ-5 рейтинга из БД, блок «Как это работает» из трёх шагов; CTA ведут в `/tasks/20` и `/track`. Расчёт рейтинта вынесен в `lib/ranking.ts` и используется `/api/rating`, `/track` и лендингом.

## Аккаунты и гостевой режим (FR-7)

Email+пароль (`/auth/register`, `/auth/login`): пароль argon2id (m=19456, t=2, p=1), ник 3–24 `[A-Za-z0-9_-]`, email публично не отдаётся. Восстановление: токен TTL 1 ч, одноразовый, rate limit 5/час с IP, письмо ловится локальным mailpit (`docker compose up -d mailpit`, web: SMTP_HOST/SMTP_PORT). GitHub OAuth env-gated: без `GITHUB_ID`/`GITHUB_SECRET` кнопка скрыта, с ключами — authorization-code flow; при занятом email нужна явная привязка, автослияние отключено. `GITHUB_API_URL` (mock-провайдер, `oauth-smoke`) учитывается только при `NODE_ENV != production` и `ENABLE_DEV_LOGIN=1` либо `NODE_ENV=development`; в проде переменная игнорируется и используется `https://github.com` / `https://api.github.com` (смоук проверяет прод-конфиг с подставным `GITHUB_API_URL`). `dev-login` работает только при `NODE_ENV != production && ENABLE_DEV_LOGIN=1`.

Гость — `users.is_guest` + cookie `php_ex_guest`: видит полный вердикт, но без рейтинга, подсказок и места в лидерах. Лимит 3 уникальные задачи; на 4-й — нативный `<dialog>` (браузер даёт focus-trap/Esc/возврат фокуса) с кнопками «Создать аккаунт / Войти / Позже»; «Позже» не снимает блок. При регистрации/входе `GuestMigration` переносит task_progress/submissions/drafts/theory_progress и разово начисляет рейтинг за перенесённые AC (`rating_events.migrated_from_guest`); повторный вход не дублирует перенос.

## Адаптив и доступность (T13)

Breakpoints 620 / 900 / 1080, mobile-first. На `<900` экран задачи — вертикальный столбец (условие → редактор → тесты), редактор 260 px; на `<620` футер редактора с «Проверить» закреплён внизу вьюпорта и поднимается над клавиатурой через `visualViewport` (`--kb-inset`) + `env(safe-area-inset-bottom)`; странице добавлен нижний отступ, чтобы кнопка не перекрывала контент. Фильтры каталога — нативный `<details>/<summary>`, таблицы (каталог, рейтинг, профиль, тесты, hero) — в `.table-scroll` с `role="region"`, `tabindex="0"` и подписью; страница не скроллится по горизонтали на 320/375/620/900/1080/1440. На `<620` хедер переносится в две строки, навигация остаётся доступной (горизонтальный скролл), `--nav-h` увеличивается до 104 px.

Клавиатура: skip-link → основной контент, один `<main>`, подписанные `<nav>`/`<aside>`, `:focus-visible` — циан 2 px. Полный цикл registration → catalog → task → Monaco → submit → verdict → hint → rating проходит без мыши; Monaco: Ctrl+Enter — отправить, Ctrl+M — выйти из Tab-режима (подсказка в UI). Native `<dialog>` для гостевого лимита даёт focus-trap/Esc без самодельных ловушек. `prefers-reduced-motion`: `scroll-behavior: auto`, movement только по `no-preference`; под T13-скриптом 0 активных анимаций. Зум 200% и 320 px — без обрезаний.

Контраст токенов v1.1 (WCAG 2.1, отчёт `npm run contrast:report`):
`--ink/--bg` 16.91:1, `--ink/--surface` 15.13:1, `--muted/--bg` 8.69:1, `--muted/--surface` 7.77:1, `--faint/--surface` 4.71:1 (все ≥4.5:1); `--cyan/--bg` 12.17:1, `--php/--bg` 4.82:1 (≥3:1 для UI/focus); `--success` 9.72:1, `--danger` 5.53:1, `--warning` 9.53:1 на `--surface`. Axe-core: 0 critical/serious на 9 экранах.

## Звук

`lib/sound.ts` — WebAudio-менеджер §4.9: мастер-гейн 0.13, `AudioContext` создаётся и `resume`'ится только из пользовательского жеста (`unlock()` в обработчике отправки). События только на `/tasks/[id]`: щелчок отправки, тик пройденного теста, арпеджио на AC, низкий буз на WA/CE; в теории/каталоге/рейтинге тихо, фоновой музыки нет. Один переключатель в хедере (volume-2 / volume-x, `aria-pressed`, подпись «Звук»), состояние в `localStorage` (`php-ex:sound`), по умолчанию включён; mute мгновенно обнуляет мастер-гейн. Не зависит от `prefers-reduced-motion`.

## API

Cookie-сессия: `php_ex_session=dev-seed-token` (seed-пользователь `seed`).

```http
POST /api/submissions  { "task_id": 20, "code": "<?php ..." }
GET  /api/submissions/:id          # {status, verdict, ms, rating_delta, msg, tests}
GET  /api/submissions/:id/stream   # SSE: test_done, verdict; в payload есть rating_delta
```

`rating_delta` — дельта рейтинга именно за эту отправку: `10 × complexity` только при первой AC, иначе `0` (тип из `@php-ex/shared` — `SubmissionResultDTO`). `reason` в `rating_events` принимает только `ac` и `hint`; «уже решено» — UI-метка для повторной AC с `delta 0`.

Повторная отправка того же кода (`code_hash`) возвращает кэшированный вердикт и не меняет рейтинг.

## Рейтинг и стрик

Гранулярность стрика — UTC (`toISOString().slice(0, 10)`); сервер должен запускаться с `TZ=UTC`, чтобы граница дня совпадала с расчётом. Логика вынесена в `nextStreak()` из `@php-ex/shared`; смоук с подменой дат: `npx tsx scripts/streak-smoke.ts`.

## Песочница judge

Базовый seccomp-профиль взят из `moby/profiles` (`seccomp/default.json`, upstream-источник дефолтного профиля Docker): `defaultAction: SCMP_ACT_ERRNO` с allowlist разрешённых syscall. Локальный файл `apps/judge/seccomp.json` — копия этого профиля, без самописного deny-list. Дополнительные ограничения контейнера заданы в `runner.ts`: `network=none`, `read-only`, tmpfs 32 МБ, 128 МБ памяти, 0.5 CPU, 64 PID, `cap-drop=ALL`, `no-new-privileges`.

Проверено на `php:8.6-cli-alpine` (PHP 8.6.0): pipe-оператор `|>` работает; `clone with` работает в синтаксисе `clone($obj, ['prop' => value])` внутри метода readonly-класса (эталон задачи 33). Попытка изменить readonly-свойство из глобальной области даёт ошибку `Cannot modify protected(set) readonly property ... from global scope` — это семантика readonly, а не отсутствие фичи.
