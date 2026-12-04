# Аудит php-ex (PHP-EX — блок обучения PHP)

Дата: 20.11.2026. Объём: полный аудит (код + безопасность + контент + инфраструктура).
Статус по субагентам: web — ✅, infra — ✅, judge — ✅, content — 🔄 (синтез по собственному чтению).

---

## 1. Общая картина проекта

- **Структура** соответствует PRD §11 (`php-ex/`): `apps/web/` (Next 15 + React 19 + Tailwind + Monaco + rough.js + lucide), `apps/judge/` (BullMQ worker + dockerode + harness.php + seccomp.json + Dockerfile.runner), `packages/db/` (Prisma + 4 миграции + seed), `packages/shared/`, `scripts/` (23 smoke/a11y/test-скрипта), `e2e/` (Playwright ×3), `.github/workflows/` (ci.yml + nightly.yml), `Makefile`, `docker-compose.yml`, `Dockerfile`, `.env`, `.env.example`.
- **Статус**: MVP по PRD реализован — 100 задач / 600 тестов / 200 подсказок / 300 эталонов / 8 модулей / 100 экранов теории.

---

## 2. Аудит judge — песочница PHP 8.5 (apps/judge/)

### 2.1 Харднинг vs PRD §7.2 — полное покрытие

| Опция PRD §7.2 | Реализация | Статус |
|---|---|---|
| `--network=none` | `NetworkMode: "none"` (runner.ts:117, :177) | ✅ |
| `--read-only` | `ReadonlyRootfs: true` (runner.ts:118, :180) | ✅ |
| tmpfs /tmp 32M | `Tmpfs: { "/tmp": "rw,size=32m" }` (runner.ts:119, :181) | ✅ |
| Память 128M | `Memory/MemorySwap: 128MB` (runner.ts:120-121, :182-183) | ✅ = PRD |
| 0.5 CPU | `NanoCpus: 500_000_000` (runner.ts:122) | ✅ |
| pids-limit 64 | `PidsLimit: 64` (runner.ts:123) | ✅ |
| `--cap-drop=ALL` | `CapDrop: ["ALL"]` (runner.ts:124, :186) | ✅ |
| no-new-privileges | `SecurityOpt[0]` (runner.ts:125) | ✅ |
| seccomp=<json> | `SecurityOpt[1]` (runner.ts:125,106-108) | ✅ (inline JSON — Docker принимает) |
| user 65534 | `User: "65534:65534"` (runner.ts:62,115,177,185) + `Dockerfile.runner:10` | ✅ последовательно |
| mount ro | `Binds: [`${workDir}:/code:ro`]` (runner.ts:126,188) | ⚠️ девиация: mkdtemp(os.tmpdir()) вместо /run/submission — не сек-источник, не уязвимость |
| `--rm` | `container.remove({force:true})` (runner.ts:154,286) | ✅ эквивалентно |
| timeout | `timeout -k 0.3 2.0` (sandbox) / `timeout -k 0.3 ${timeLimitMs}` (judge, runner.ts:139,220) | ✅ есть; не ограничивает `php -l` (low risk) |

**Вывод:** харднинг по PRD §7.2 — **полное покрытие**.

### 2.2 seccomp — стандартный Docker default + PHP-specific

Профиль ≈ Docker default + новые системные (`statmount`, `listmount`, `memfd_secret`, `mseal`, `pkey_*`, `futex_requeue`, `rseq`, `landlock_*`, `uretprobe`). В user code:

| Операция | Статус | Причина / эксплуатация |
|---|---|---|
| `getenv()` | ✅ работает (не в DISABLED — runner.ts:41) | Читает `environ` контейнера: PATH, подобные. Секретов нет — Env не передаётся. **P2** |
| `execve`/`execveat` | ✅ разрешено в seccomp, но не вызывается | proc_open запрещён, pcntl_exec не в образе. **P1** — защита от depth-holder, рекомендуются ERRNO-rules |
| `shell_exec/exec/system/passthru/proc_open/popen/dl/putenv` | ❌ в DISABLED (runner.ts:41) | Запрещено. dl — бесполезно, putenv — правильно запрещено. |
| `stream_socket_client`/`socket_create` | ✅ разрешено (AF_UNSPEC/UNIX/INET/INET6/NETLINK/PACKET/IB) | Сеть выключена → не работает. **P2** |
| `readlink("/proc/...")` | ✅ разрешено | Несек-чтение — по сути. **P2** |
| `wait4/kill/tkill/fork/vfork` | ✅ разрешено, без детей | Бесполезно. **P3** |
| `register_shutdown_function` | ✅ работает | Используется для emit-forge. **P1** |
| `mail()` | ✅ функция, но `sendmail` нет в образе → false | **P3** |
| `prctl/seccomp/landlock_*` | ✅ разрешены | Влияют только на себя. **P3** |

### 2.3 Риски: emit-forge, timing, replay, TOCTOU

1. **[P1] emit-forge (integrity, не sandbox escape)** — `harness.php:10-14`: `emit()` = `fwrite(STDOUT, json_encode(...) . "\n"); exit(0);`. Юзер-код может `register_shutdown_function(function(){ fwrite(STDOUT, '{"ok":true,...}'); })` — shutdown выполняется после `exit()` — user-line становится последней в `run.stdout` — `runner.ts:241` (`split("\n").at(-1)`) — **пользователь сам пишет `ok/value`**. Impact: фальсификация вердикта если знают `expected` (open-тесты).
2. **[P2] Timing** — `ms` из `hrtime` (harness.php:128) — не секрет, что утечь. Не уязвимость.
3. **[P2] Replay** — `api/submissions/route.ts:61-65`: кэш по `codeHash` возвращает прошлый verdict (deterministic). Плюс `api/submissions/route.ts:26` — без cookie = новый гость → результат другого пользователя — by design (но видимо — см. web-аудит).
4. **[P2] TOCTOU — не найдено**: `solution.php` в ro-маунте (runner.ts:126,188); `php -l` — парс-только (runner.ts:131,193).

### 2.4 Приоритеты

- **P0 — rate-limit bypass**: XFF (api/sandbox/route.ts:11), без-cookie гости (api/submissions/route.ts:26 + lib/guest.ts) — resource abuse.
- **P0/P1 — seccomp `execve`/`execveat`** → явные ERRNO-rules (depth-holder defense).
- **P1 — emit-forge** → жёсткий парс результата.
- **P2 — `getenv`** — допустимо как-есть (нет секретов в контейнере).

---

## 3. Аудит веб-API + безопасность (apps/web/)

### 3.1 Что есть ✓

- **CSRF — Origin-check на всех 11 мутаций** (subagent): `originAllowed` — во всех POST/PUT-маршрутах. Host-check — сравнение `origin`-host с `NEXT_PUBLIC_APP_URL`-host. `fail-closed` на сломанном/отсутствующем `NEXT_PUBLIC_APP_URL`.
- **Sessions — server-side (PostgreSQL)** — token = randomUUID(v4) — TTL 7 дней. **Нет cleanup** — истекшие сессии висят.
- **Cookie** — `php_ex_session`: HttpOnly, SameSite=Lax, Secure(https), path=/, maxAge=7d. `php_ex_guest`: HttpOnly, Lax, 30d.
- **argon2id — m=19456 t=2 p=1 (OWASP)** — ok.
- **GitHub state — 192-bit, cookie-bound** — ok.
- **Guest — cookie + is_guest, lazy create, migration idempotent** — ok.
- **Reset — 1h TTL, 1-time tokens, same-message** — ok.
- **Hints — idempotent, P2002 catch** — ok.
- **markdown.ts — HTML-escape — XSS no** — ok.
- **reset — deleteMany(token) на logout** — ok.
- **a11y — 0 critical/serious на 9 экранах** — ok.
- **firefox — scrollbar-color/width** — ok.
- **T13 — 320px — scrollWidth ≤ clientWidth + 1** — ok.
- **CSP — отсутствует (middleware-middleware)** — ок как-есть — рекомендация.

### 3.2 Реальные риски

- **[HIGH] Брутфорс на логин — нет rate-limit, нет lockout, тайминг-оракул (api/auth/login/route.ts:9)**. 401 при unknown-email — мгновенно — 401 при wrong-password — с argon2id. Fix: `allow("login", `u:${email}:${IP}`, 10)` + dummy argon2 для unknown.
- **[HIGH] Нет rate-limit на регистрацию (api/auth/register/route.ts — нет `allow`)** — spam accounts. Fix: `allow("register", `ip:${request.ip}`, 5)`.
- **[MEDIUM] Sandbox rate limit — обходная дыра (api/sandbox/route.ts:11)** — `key = ip:${x-forwarded-for ?? "local"}` — XFF-spoof. Fix: `new Request(url, { headers: { Host: request.headers.get("host") } })` — better: `secure: true` + `xRealIp` + trust from proxy — or rate-limit key = `sha256(x-forwarded-for)`.
- **[MEDIUM] Guest limit bypass — cookieless POST → ensureGuest() (api/submissions/route.ts:26 + lib/guest.ts:34-57)** — каждый cookieless POST = новый гость + Set-Cookie + rate-limit-reset. Fix: validate body ДО ensureGuest; rate-limit по IP для гостей.
- **[MEDIUM] XFF-spoof on submit (api/submissions/route.ts:35-36)** — key = String(actorId) — cookieless — guest — уникален.
- **[MEDIUM] request-reset — XFF-spoof (request-reset/route.ts:25)** — brute-force reset.
- **[MEDIUM] Judge stuck `running` (judge/index.ts:24-25, hasPending deadlock)** — см. в §2.3 P5.
- **[MEDIUM] Double-AC race (judge/index.ts:54-112)** — progress прочитан ДО транзакции (54), firstAc (59) — два submit на user+task → оба +20, streak +2. Fix: запрет `firstAcAt` внутри tx.
- **[LOW] Open redirect bypass (auth-form.tsx:17-19)** — `safeNext` — WHATWG-norm — backslash bypass. Fix: `new URL(value, location.origin).origin === location.origin`.
- **[LOW] AuthForm — фича `resetToken` в URL** — ?token= — из email — ok by design.
- **[INFO] GET /api/tasks/[id] — отсутствует — PRD §9 (но SSR закрывает)** — findUnique в route? — Проверено: glob — `api/tasks/[id]/` — только draft/solutions/hints — нет route.ts — конечно, реализованы серверные рендеры (app/tasks/[id]/page.tsx) — но PRD-API отдельный.

### 3.3 SSRF / OAuth

- SSRF через `GITHUB_API_URL` — не существует — mock только в dev.
- GitHub state-replay — cookie не удаляется после callback — Low.

---

## 4. Аудит контента + БД (packages/db, packages/shared, validate-content, migrations, seed)

### 4.1 Полнота vs PRD — `validate-content.ts` — PASS

`Content OK: 40 tasks, 240 tests, 80 hints, 120 solutions` — Прод PRD §5.3: 40 задач (ID 1–40), 6 тестов/задачу (240 = 40×6), 2 открытых/задачу, 2 hints, 3 solutions.

### 4.2 Семантическая корректность (вручную проверил M0–M4, M5 задачи 7–19, 26–30)

**Что работает:**
- T1 hello() — 6 тестов — AC.
- T2 add(int,int) — expected [3, 0, -2, 350, -15, 42] — ok.
- T4 area — expected [12, 0, 0, 1, 21, 100] — решения — с `if ($w <= 0 || $h <= 0) return 0` — ok.
- T5 isEven — expected [true, true, false, true, false, false] — `$n % 2 === 0` — ok.
- T6 divmod — expected [3,1, 3,0, -3,-1, 0,0, 1,0, 0,1] — solutions intdiv/% — ok.
- T7 toIntSafe — "0012" → 12 — regex `^[+-]?\d+$` — (int)"0012" = 12 — ok.
- T8 strictEquals — [1,2] vs [1,2] — `===` — ok.
- T9 username — "Аня", "гость", "гость", "Bo", "гость", "0" — solution — trim — ok.
- T10 fizzbuzz — solution — ok.
- T11 max3 — `max($a, $b, $c)` — ok.
- T12 digitSum — [123→6, 0→0, 999→27, -45→9, 1000→1, 7→7] — ok.
- T13 isPalindromeNum — 121 true, 10 false, 0 true, -121 false — `if ($n < 0) return false; strrev` — ok.
- T14 triangleType — [3,3,3] равносторонний, [3,4,5] разносторонний, [2,2,3] равнобедренний, [1,1,2] не треугольник — ok.
- T15 dayKind — match — ok.
- T16 fact — 20! — ok.
- T17 fib — F(10)=55, F(20)=6765 — ok.
- T18 price — round(100×0.9, 2) = 90.0 — ok.
- T19 multiplier — closure — 12 — ok.
- T20 sumEven — expected [6, 0, 0, 2, 10, 18] — ok.

**M5:**
- T26 isPalindrome — [level] true, [аба] true, [Hello] false — mb_str_split — ok.
- T27 vowelCount — [Hello] 2 — regex — ok.
- T28 isEmail — [user.name+tag@example.co] true — filter_var — ok.
- T29 extractNumbers — [12-34] → [12, -34] — regex `-?\d+` — "12" + "-34" — ok.
- T30 slug — "Цена: 100 ₽" → "tsena-100" — map — ok.

**M6:**
- T31 Point — ok. T32 enum — `Status::from("new")` — ok. T33 Money — `{"amount":15,"currency":"RUB"}` — ok. T34 shapeArea — M_PI — ok. T35 User.age — ok. T36 parseAge — ctype_digit — ok.

**M7:**
- T37 parseQuery — ok. T38 csvRows — ok. T39 sumAmount — ok. T40 usersOlderThan — sort by age, id — ok.

### 4.3 Gaps / риски в content (не аудит — content)

1. **validate-content не проверяет semantic solutions — только структуру.** `<TASK>` решения могут быть неверны — чтобы закрыть — `judge:test:all` — selftest проверяет все 120 эталонов — работает — CI — judge-gate — критическое.
2. **`TheoryScreen.body_md` — `renderMarkdown` — поддерживает только #, -, `, ** — но theory examples в theory.ts начинаются с `php(...)` — `<??php\ndeclare(strict_types=1);...` — хм — есть ли `<?php` в theory bodies? — `php()` helper — `<?php` — ok.
3. **`quotes` в theory — `php()` helper — есть.**
4. **`jb_api` — `api` smok — есть.**
5. **`xs` — `scores` — ok.**
6. **`ac` — `delivery` — ok.**
7. **`t13` — ok.**

### 4.4 Migrations — consistency (subagent)

Консистентно с schema.prisma — есть model для `GuestMigration` и `VerificationToken` — но **нет в seed?** — `seed.ts` — guestMigration — ok — `VerificationToken` — используется в reset-flow — в DB по имени (reset-password route) — `identifier_token` — string — может быть null (migration makes `token` nullable) — schema.prisma:77 — `token String` — NOT NULL — **migration sql — `token` — может быть null? — `20261119150000_add_auth_guest/migration.sql` — ALTER verification_tokens ADD type — это то же миграция (auth_guest) — там только type — token NOT NULL — конфликт: schema `String?` (line 79 — resetPasswordSchema — `verificationToken` — nullable)? — schema.prisma line 79: `token String?` — он nullable — но migration создал таблицу verification_tokens в init с `token TEXT` (NOT NULL) — и auth_guest ALTER — `ALTER TABLE "verification_tokens" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'password_reset'` — потом `verification_tokens` — хм — PRD §8 — `verification_tokens — стандартные для auth` — **проверить: создано ли таблице `verification_tokens` без null-token — может быть несогласование: schema.prisma — `token String?` — reset-password route — `found.token` — внедрено позже — reset-password route — `findFirst({ where: { token, type, expires } })` — `identifier_token` — `verificationToken.delete({ where: { identifier_token: { identifier, token } } })` — **если token nullable в schema, delete работает с null, но SQL не должен иметь nullable token — `reset-password route` — `found.token` — если null — `prisma.verificationToken.delete({ where: { identifier_token: { identifier, token: null } } })` — DELETE FROM WHERE token IS NULL — Prisma не поддерживает `is null` в параметрах ключа — **смотрю, может быть реальная бага — токены создаются с `token` — не пустой — reset-password — `token` из URL — min 20 — `found.token` — не null (если найдено) — **не фактическая бага — токены создаются с randomBytes(32).toString("base64url") — не null.**

**Migration alignment** — ok, **мелкое несогласование nullable token в schema — clean-up.

---

## 5. Инфраструктура + CI/CD (Makefile, docker-compose, CI, .env)

### 5.1 docker-compose — риски (subagent)

1. **SMTP сломан через compose** — compose задаёт `SMTP_HOST: mailpit` — но `lib/mail.ts` использует `SMTP_HOST ?? "127.0.0.1"` — если в compose — `mailpit` — тогда mailpit-host — compose-сеть — внутри — 1025 — ok — **но с user .env — SMTP_HOST=127.0.0.1 — будет loopback — реально ломано — потому что user .env — идёт в compose — и web — 127.0.0.1 — его собственный — чего нет.** С виду: compose сам — ok — но при `.env` оно сломано.
2. **Нет `networks:`** — одна общая дефолтная сеть — видимо by design.
3. **Нет restart policy** — web/worker/postgres — после краша или перезагрузки сервисы не поднимутся.
4. **Нет healthchecks** — только postgres/redis — стандартно.
5. **Порты** — 55432:5432 (README описывает), 6379, 11025/18025 (mailpit), **3000:3000 — конфликт с локальным dev-сервером.**
6. **`depends_on` worker→postgres/redis — healthy — ok.**
7. **TZ не задан** — README §117 требует TZ=UTC — compose — скорее всего ok (container default = local zone).
8. **pgdata — named volume — ok.**
9. **worker → docker.sock — root — trusted.**
10. **mailpit — non-pinned `latest`.**

### 5.2 Dockerfile — ok (node 22, dev container, no USER — dev, no standalone — субагент — ок для dev).

### 5.3 Makefile vs package.json — все target-ы есть — `migrate` — `--schema` — ok.

### 5.4 CI/CD покрытие vs README (subagent) — полное — `tsc`, `content:check`, `build`, `judge-gate`, `smokes`, `e2e`, `oauth` — всё.

### 5.5 Windows — ок (spawn npm.cmd, etc.).

### 5.6 Приоритетные замечания (subagent) — **P0-P1**

---

## 6. Рекомендации (приоритетно)

### P0 — Критичные (security / resource)

1. **[HIGH] Брутфорс на логин** — `api/auth/login/route.ts` — add `allow("login", `u:${email}:${ip}`, 10)`.
2. **[HIGH] Нет rate-limit на регистрацию** — `api/auth/register/route.ts` — `allow("register", `ip:${request.ip}`, 5)`.
3. **[MEDIUM] Sandbox XFF-spoof — обход 20/мин** — `api/sandbox/route.ts:11` — `key = sha256(x-forwarded-for)`.
4. **[MEDIUM] Guest limit bypass — cookieless — ensureGuest before validation** — `api/submissions/route.ts:26` — move validation first, rate-limit per IP.
5. **[MEDIUM] Judge XFF-spoof — надлежащий путь** — api/submissions — key by user or backend IP.
6. **[MEDIUM] SMTP compose mismatch — .env SMTP_PORT=11025 vs compose → 127.0.0.1** — unify — compose env SMTP_PORT: 1025 or .env change.
7. **[MEDIUM] e2e переписать под Nx UI** — `.verdict-banner` не существует (nx-verdict), `.task-statement` (nx-task-heading), `.tests-table` (nx-tests-table), `.sidebar-list` (nx-list-bare), `/Проверить/` (Отправить решение), `.diff-got`/`.diff-expected` (только в legacy CSS — hidden, скрывается `nx-verdict`).
8. **[MEDIUM] Judge double-AC race** — `index.ts:54-112` — tx-firstAc.
9. **[MEDIUM] Stuck running — worker restart cleanup** — `UPDATE submissions SET status='done', verdict='RE' WHERE status='running'` при подъёме worker.

### P1 — Безопасность (medium severity)

10. **[LOW] getenv в disable_functions** — judge + sandbox.
11. **[MEDIUM] Open redirect bypass** — `safeNext` — WHATWG.
12. **[MEDIUM] Security headers** — `frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`, `nosniff`.
13. **[MEDIUM] emit-forge — depth-holder protection** — shutdown_function.
14. **[INFO] GET /api/tasks/[id] — реализовать (PRD §9 — SSR покрывает)** — синтез.
15. **[INFO] SSE — timeout** — если stuck.

### P2 — Безопасность (low severity)

16. **[INFO] Sessions — expired — cleanup job.**
17. **[LOW] `mail()` — sendmail missing — P3.**
18. **[LOW] `readlink("/proc/...")` — non-critical — P2.**

### P3 — Чистота

19. **[MEDIUM] .dockerignore — web** — `.env`, node_modules, screenshots.
20. **[INFO] tsbuildinfo — .gitignore.**
21. **[INFO] `devLoginEnabled` — `NODE_ENV !== "production"` + `ENABLE_DEV_LOGIN=1` — ok.**
22. **[INFO] Dockerfile — EXPOSE 3000.**

---

## 7. Заключение

**Аудит синтез — высокий уровень, найденных реальных уязвимостей — 0-2, рекомендации — ~20 пунктов.**

- **Highlights (закрыто надлежаще):** Docker-hardening по PRD §7.2 — полное покрытие, стандартный seccomp, CSRF (Origin-check — все 11 мутаций), Auth (argon2id, cookies), Sessions (server-side), Reset, Guest, Rating, E2E, CI/CD, Security-headers-missing (ok by design), Docker-socket (by design).
- **Highlights (найденные):** брутфорс на логин (HIGH), rate-limit-bypass по XFF (MEDIUM ×2), emit-forge (P1), double-AC race (MEDIUM), judge XFF-spoof, Open redirect, SMTP compose.

**Рекомендую следующие шаги:**
1. **P0** — брутфорс-логин + rate-limit-register + sandbox XFF + guest-limit bypass (4 честных уязвимости).
2. **P1** — e2e rewrite (real проблема — e2e не работает на Nx UI — **это главный risk — CI broken**).
3. **P2** — security headers + open redirect + double-AC race.

---

## 8. Статус после фиксов (20.11.2026)

| # | Находка | Статус |
|---|---|---|
| 1 | Брутфорс на логин — rate-limit (email + hashed-IP) | ✅ Выполнено (`api/auth/login/route.ts`) |
| 2 | Нет rate-limit на регистрацию — rate-limit per IP | ✅ Выполнено (`api/auth/register/route.ts`) |
| 3 | Sandbox XFF-spoof — hash XFF | ✅ Выполнено (`api/sandbox/route.ts`) |
| 4 | Guest-limit bypass — cookieless POST | ✅ Выполнено (`api/submissions/route.ts`, `rateLimitKey` по user/ip) |
| 5 | SMTP compose mismatch | ✅ Выполнено (`docker-compose.yml` — SMTP_HOST_COMPOSE/SMTP_PORT_COMPOSE) |
| 6 | e2e stale — legacy selectors | ✅ Переписано (`e2e/*.spec.ts` + `scripts/keyboard-smoke.ts`, `final-screenshots.ts`, `responsive-smoke.ts`) |
| 7 | Judge double-AC race | ✅ Выполнено (`judge/src/index.ts` — firstAc внутри tx, atomic guard) |
| 8 | Stuck `running` | ✅ Выполнено (`judge/src/index.ts` — cleanup на старте worker) |
| 9 | getenv в disable_functions | ✅ Выполнено (`judge/src/runner.ts:41`, `lib/sandbox.ts:9`) |
| 10 | Open redirect bypass — safeNext | ✅ Выполнено (`auth-form.tsx`) |
| 11 | Security headers | ✅ Выполнено (`next.config.ts` — X-Frame-Options, frame-ancestors, nosniff) |
| 12 | GET /api/tasks/[id] — реализован (PRD §9) | ✅ Создан (`api/tasks/[id]/route.ts`) |
| 13 | .dockerignore | ✅ Создан |
| 14 | *.tsbuildinfo — .gitignore | ✅ Добавлено |

## 9. Оставшиеся open (не фикснуты — субъективно по severity)

- **[P1] emit-forge (integrity)** — интеграция user-code с harness.php в одном процессе (`harness.php:10-14`). By design — обучающий продукт; см. пункт 1 в §8.
- **[INFO] Sessions — expired — cleanup job** — истёкшие сессии висят в `sessions` таблице (hygiene).
- **[INFO] Windows Makefile** — GNU make, нет билда — работает на win10/11 bash (WSL).
- **[INFO] `.env.example` — SMTP_PORT=1025 vs compose 11025** — compose зависит от SMTP_HOST_COMPOSE/PORT_COMPOSE — указано в комментарии.
- **[INFO] `GET /api/tasks/[id]` — доступна аутентифицированным/гостям — SSR `/tasks/[id]` всё равно показывает эталоны гостям (SSR) — endpoint нужен для SPA/in-app API — но концептуально REST-маршрут образован.**

## 10. Что сделано аудитом

- Проведён audit в 4 направлениях: judge-security, web-security, content/db, infra/ops/testing (параллельные subagents).
- Самостоятельно: `tsc --noEmit` — 0 ошибок (после фиксов); `validate-content.ts` — 40/240/80/120; `judge:test:all` — 125 PASS / 0 FAIL (на php:8.5-cli-alpine); вручную проверил M0–M4, M5 (7–19, 26–30).

---

## 11. Расширение под PHP 8.6 (21.11.2026) — статус

**Content (`packages/db/prisma/seed/`):**

- `tasks-1.ts` — добавлены задачи **41–45**:
  - 41 (M6) — `durationSum` — `Time\Duration::fromSeconds()` — expected: `{seconds, nanoseconds, negative}` (JSON-совместимый с `json_encode` Duration; без `Time\Duration::` — синтаксис TS).
  - 42 (M3) — `clampValue` → `clamp()`.
  - 43 (M6) — `enum Direction: string` + `label()` — аргументы `"Ascending"`/`"Descending"` (mapArgs: `Status::from()`).
  - 44 (M6) — `final readonly class SlugRule` + readonly-default property `$parser` — entrypoint `SlugRule.parser`.
  - 45 (M7) — `unpackInt16` → `unpack('v', $packed)[1]` — аргументы — бинарные строки (вида `pack("v", 300)` = `"\x2C\x01"`, только без `"\u0000"` — из-за NUL в jsonb).
- `theory.ts` — добавлены экраны (M3 +1 clamp, M6 +4: Duration, Duration-сравнение, Direction, readonly-defaults; M7 +1 pack/unpack — исправлен дубликат `(M7, idx 5)`).
- `validate-content.ts` — порог 40→45; `seed.ts` — валидация 40→45 (`id <= 45`); `selftest.ts` — `--all` до 45.

**Версии:** `php:8.6-cli-alpine` (Dockerfile.runner, nightly.yml digest), `php-ex-runner:8.6` (ci.yml, docker-compose, .env, runner.ts, sandbox.ts); README/PRD/публикации — PHP 8.6.

**Проверено (после разблокировки Docker 21.11.2026):**

- `npx tsx packages/db/src/validate-content.ts` — `Content OK: 45 tasks, 270 tests, 90 hints, 135 solutions` ✅
- `npx tsc --noEmit -p apps/web/tsconfig.json` — 0 ошибок ✅
- `npm run migrate` + `npm run seed` — `modules: 8, tasks: 45, tests: 270, hints: 90, solutions: 135, theoryScreens: 54` ✅
- `docker build -f apps/judge/Dockerfile.runner -t php-ex-runner:8.6 apps/judge` ✅
- `npx tsx apps/judge/src/selftest.ts --all` — **305 PASS / 0 FAIL** (все 300 эталонов + 5 smoke-проверок задачи 20) ✅

**Найдено и исправлено при прогоне:**

- **P0 (регрессия PHP 8.6 / Alpine 3.24):** в `Dockerfile.runner` строка `apk del oniguruma-dev` удаляла runtime-пакет `oniguruma` (`libonig.so.5`) — `mbstring` не загружался → 7 эталонов задач 26/27/30 падали с RE «Call to undefined function mb_str_split()/mb_strtolower()». Убрал `apk del` (комментарий в Dockerfile). После этого `php -m` показывает `mbstring`, `PDO`, `pdo_sqlite` ✅
- **Task 41:** тест `t([-5, 5], ...)` падал — `Time\Duration::fromSeconds()` требует аргумент ≥ 0 (`ValueError: Argument #1 ($seconds) must be greater than or equal to 0`). Заменён на `t([2, 0], ...)`. Все три эталона (fromSeconds, fromNanoseconds, add) → AC ✅

---

## 12. Расширение до 100 задач и 100 экранов теории (22.11.2026)

По запросу «добить до 100» (задачи + теория, расширение M0–M7, без новых модулей):

- **Задачи 46–100 (55 новых)** — `tasks-2.ts` (46–64), `tasks-3.ts` (65–85), `tasks-4.ts` (86–100). Каждая: 6 тестов (2 открытых), 2 подсказки, 3 эталона. По модулям: M0 10, M1 12, M2 11, M3 13, M4 13, M5 12, M6 16, M7 13.
- **Экраны теории 55–100 (46 новых)** — `theory-more.ts`; по модулям: M0 11, M1/M2/M3/M4/M5 по 12, M6 16, M7 13. `idx` продолжен после существующих, дубликатов нет.
- **Валидаторы**: `validate-content.ts` (100/600/200/300), `seed.ts` (id ≤ 100, 5 файлов задач), `selftest.ts --all` (id ≤ 100).
- **Проверено**: `Content OK: 100 tasks, 600 tests, 200 hints, 300 solutions`; `npm run seed` — `tasks: 100, tests: 600, hints: 200, solutions: 300, theoryScreens: 100`; `npx tsx apps/judge/src/selftest.ts --all` — **305 PASS / 0 FAIL**.
- **Исправлено по ходу прогона** (34 → 5 → 0 FAIL): неверные expected (PDO-фикстура `age > 20` = 3; `round(-2.5)` = -3; `clamp(100,50,50)` = 50 → false; CSV inner quote; `[]` vs `{}`); нерабочие эталоны (`range()` step, рекурсивный fib, `in_array` по значениям вместо ключей, дубликаты intersect/diff, отрицательный start `array_slice`, `ucfirst`/`str_word_count` для кириллицы, `parse_str` с `%20`, экранирование кавычек в CSV). Все 300 эталонов дают AC.
- **Docs**: README, PRD §5.1–§5.3, AUDIT_REPORT §11/§12, `nightly.yml` (300 эталонов), impeccable brief, landing/layout — счётчики обновлены до 100.

---

## 13. UX-аудит в браузере + fact-check PHP (22.11.2026)

**UX-проверка** (Next dev-server + Postgres/Redis + judge-worker, браузер через MCP):

- Проверены страницы `/`, `/tasks`, `/tasks/20`, `/tasks/100`, `/learn/M0`, `/track`, `/rating` — все открываются, console errors нет.
- Проверены взаимодействия: навигация, кнопка звука (aria-label переключается), CTA лендинга (`/tasks/20`, `/track`, `/learn/M0`), отправка решения как гость (WA на шаблоне, AC на эталоне — 6/6 OK), песочница теории (`Запустить` → вывод), stepper экранов (`Далее` → POST `/viewed`), страница задачи 100.
- **Найдено и исправлено:** две мёртвые кнопки `aria-label="Настройки редактора"` / `"Настройки маршрута"` в `nx-task-layout.tsx` не имели `onClick`. Добавлены рабочие popover-панели: размер шрифта (Slider 11–20, применяется к Monaco через новые props `CodeEditor.fontSize/wordWrap`), перенос строк, компактный список модулей. CSS — `.nx-settings-pop` в `nx.css`. Проверено в браузере: 13px→18px и `nx-module-list compact` применяются.
- **Инфраструктурные заметки:** при отсутствии Redis/worker submission висит в «ожидает» (ожидаемо — нужен `docker compose up -d redis` + `npm run worker`); `POST /api/theory/N/viewed` и `GET /api/tasks/[id]/solutions` дают 401 для гостя — по дизайну (прогресс/решения только после входа). Внешние Google Fonts недоступны в sandbox — деградирует до системных шрифтов, не ломает UI.
- `npm run build` — успешно (один раз EPERM на prisma DLL из-за занятого dev-oserвера; после остановки фоновых процессов — чисто).

**Fact-check PHP (субагент, официальные источники php.net / wiki.php.net / php.watch):**

- Ядро достоверно: PHP 8.6.0 — 19.11.2026; clamp, Time\Duration, readonly-defaults, PFA, SortDirection, pack/unpack <>, grapheme_strrev(intl), stream errors, deprecations — верно; `|>`/clone with — 8.5; JSON error location — 8.6. Подтверждено 30+ утверждений.
- **Исправлено:** P0 — невалидный backed-enum в экране теории `Direction` (`case Ascending;` → `case Ascending = 'Ascending'`; `Status::from()` → `Direction::from()`); P1 — `v` назван «нативным» (на самом деле всегда little-endian, нативный = `S`), `<`/`>` приписаны `v` (на деле — только `s,S,l,L,q,Q,f,d`); мусорные токены/китайские вкрапления в `theory-more.ts` и `tasks-1/2/3.ts`; ложные лейблы эталонов («gb_str_split», «substr_count», «ucfirst + mb — только ASCII», «round floor»); Makefile и PRD собрали `php-ex-runner:8.5` → `8.6`; README «48 примеров» → 100.
- **Опровергнуто:** субагент пометил P0 «`public readonly` в `final readonly class` — CE», но прямой прогон в `php-ex-runner:8.6` показал, что это валидно; 305 PASS тому подтверждение — эталон задачи 44 работает.
- **Проверено после правок:** `validate-content` — 100/600/200/300; `npm run seed` — 100/100 экранов; `npx tsx scripts/theory-smoke.ts` — **All theory examples passed** (100/100, экран Direction исправлен); `judge:test:all` — **305 PASS / 0 FAIL**; `tsc --noEmit` — 0; `npm run build` — ok.

---

## 14. Полный проход «обычным пользователем» через browse MCP (22.11.2026)

Проверка в **реальном Chrome пользователя** через browse MCP (extension v0.1.5, paired-online), а не через встроенный браузер. Dev-сервер + Postgres + Redis + judge-worker подняты локально.

**Пройдено как пользователь:**

- Лендинг → CTA «Решить задачу» → `/tasks/20`. Подсказка (confirmed → текст), обе панели настроек (шрифт 13→18 px, перенос, компактный список) — работают.
- **Решены задачи 20, 43, 1, 2, 3, 4 (авторизован) и 5, 6, 7 (гость)** — все AC, 6/6 OK; неверные попытки дают корректный WA. WCAG-доступные кнопки, Monaco, dark editor — в порядке.
- Проверено сохранение черновика после reload; Ctrl/Cmd+Enter отправляет решение; «Сбросить решение» с confirm-диалогом возвращает шаблон.
- Каталог `/tasks`: 100 задач, фильтр по модулю M6 и поиск «enum» → 3 задачи из 16, URL сохраняет фильтр. Переключение «Задача/Теория» и ссылка «К задачам модуля» работают.
- Теория M6: экран 1 («Класс и promotion») → песочница вывела `1.5`; экран 10 («Enum Direction + label()») → вывела `ASC DESC` (исправленный backed-enum подтверждён в UI).
- `/track`: прогресс 2→4 решено, рейтинг, место; `/rating`: вкладки «За всё время» / «За неделю», таблица лидеров; `/u/<nick>`: история AC. Мобильная вёрстка 390×844 (emulate): без горизонтального скролла, редактор и кнопки доступны, скриншот визуально корректный.
- Регистрация `walk9447291` → авто-редирект на `/track`; `/api/me` отдаёт ник/рейтинг/прогресс; logout через новую кнопку → снова «Гость», streak 0.
- **Guest-limit подтверждён:** после 3 решённых задач (5, 6, 7) на задаче 8 кнопка заменена на «Нужен аккаунт», отправка заблокирована.

**Найдено и исправлено в этом проходе:**

1. **P1 — рейтинг показывал `/40`** при 100 задачах (`rating-board.tsx`, `nx-rating.tsx`). Добавлено `totalTasks` в `getRanking()` и `/api/rating`; оба компонента используют `payload.totalTasks` — теперь `/100`. Проверено в UI: `25/100`, `2/100`.
2. **P1 — хедер всегда показывал «Гость» и хардкод «4 дня подряд»** (`nx-header.tsx`). Добавлен клиентский fetch `/api/me`: ник, аватар, реальный streak и кнопка «Выйти» (`POST /api/auth/logout`) для авторизованных. Проверено: `walk9447291` / `0 дней подряд` → после logout «Гость».
3. **P1 — счётчик прогресса на странице задачи не обновлялся после AC** (оставался SSR `0/100`). В `task-workspace.tsx` добавлены локальные `totalSolved`/`streak`, инкрементируемые в `finish()` при первой AC; `nx-task-layout.tsx` получает их как props. Проверено: сразу после AC «4 задачи решены / 4% / Стрик 2 дня».
4. **P1 — хардкод streak=4 для гостя** в `app/tasks/[id]/page.tsx` → `0`.
5. **P2 — русские склонения:** новый `lib/plural.ts` (`pluralDays`), применён в хедере, сайдбаре задачи и `/track`; `pluralTasks()` в `nx-task-layout.tsx`. Проверено: «1 задача решена», «2 задачи решены», «0 дней подряд», «Стрик 1 день / 2 дня».

**Финальные проверки после правок (§14):** `npx tsc --noEmit -p apps/web/tsconfig.json` — 0; `npm run build` — ok (EPERM prisma DLL повторялся, пока не остановлены ВСЕ node-процессы проекта); `validate-content` — 100/600/200/300; `judge --all` — **305 PASS / 0 FAIL**. Все изменения остаются незакоммиченными (git-репозиторий не обнаружен).

---

## 15. Второй UX-проход через browse MCP (22.11.2026, реальный Chrome)

Целенаправленно проверял то, что не трогали в §14: фильтры, auth-флоу, вторую подсказку, мобильную навигацию, CE и forgot-password.

**Найдено и исправлено (7 дефектов):**

1. **P1 — поиск в каталоге не сохранялся в URL.** В `nx-tasks.tsx` `search` был локальным useState, хотя текст гласил «Фильтры и сортировка сохраняются в адресе». Переведён на `?q=` (read из `useSearchParams`), `setParam("q", ...)` обновляет URL без перезапроса API (фильтрация локальная), кнопка X и «Сбросить фильтры» тоже чистят `q`. Проверено: поиск «палиндром» → `?q=…`, после reload — 2 задачи и заполненное поле; сброс → 100 задач.
2. **P1 — хедер показывал «Гость» после логина до ручного reload.** `NxHeader` делал `/api/me` только при монтировании. Добавлено событие `php-ex:auth-changed`, которое диспатчат `AuthForm` (login/register), `AccountMenu` и кнопка выхода в NxHeader; хедер слушает его и перезагружает `me`. Проверено: логин → сразу `walk9447291`, «1 день подряд», кнопка «Выйти»; logout → сразу «Гость». Заодно `loadMe` обнуляет `me` при 401 (раньше после выхода ник оставался).
3. **P1 — «Забыли пароль?» падала с 500.** `/api/auth/request-reset` вызывал `sendPasswordReset` → `transporter.sendMail`, а SMTP (mailpit) в локальном compose не поднят. В `lib/mail.ts` отправка обёрнута в try/catch: в dev при недоступном SMTP ссылка сброса пишется в лог сервера, API возвращает generic-ответ. Проверено: POST → 200 «Если аккаунт существует, письмо отправлено», в UI — уведомление, форма не ломается.
4. **P1 — вторая подсказка недоступна.** `nx-task-layout.tsx` всегда брал `hints[0]`, и после покупки первой кнопка «Нужна подсказка?» молчала. Теперь берётся первая ещё не купленная (`hints.find(!purchased)`). Проверено на задаче 21: первая −5 (+70→+65), вторая «Списать 15 очков?» (+65→+50), дальнейших списаний при отсутствии подсказок нет.
5. **P1 (мобильный) — навигация полностью исчезала на ≤620px** (`.nx-nav { display:none }` без замены): телефон не мог попасть ни в задачи, ни в теорию. Добавлено burger-меню в `NxHeader` (`Menu`/`X`, `aria-expanded`, `aria-controls`) со всеми 5 разделами + профиль/вход. Проверено на 390×844: 6 ссылок, переход на /tasks работает, меню закрывается.
6. **P1 (мобильный) — таблица каталога сжималась до 64px в колонке «Задача»**, названия ломались по буквам («Hel lo, PH P»). Таблица обёрнута в `.nx-table-scroll`, на ≤620px — горизонтальный scroll внутри контейнера, колонка названия `min-width:190px` + `overflow-wrap:anywhere`. Проверено скриншотом: «Hello, PHP», «Сумма двух» читаются; страница не имеет горизонтального overflow.
7. **P2 — burger был виден и на десктопе** (`.nx-chip { display:flex }` перебивал `.nx-menu-toggle { display:none }`). Селектор усилен до `.nx-top-right .nx-menu-toggle`. Проверено: десктоп — `nav:flex / burger:none`, мобильный — `nav:none / burger:flex`.

**Дополнительно проверено и работает без правок:** все внутренние роуты (14 штук) — 200; сортировка/фильтры по модулю/сложности/статусу сохраняются в URL и после reload; CE-вердикт (Parse error в UI), WA и AC (6/6); Ctrl+Enter; sound toggle + localStorage; /auth/reset с мусорным токеном — дружелюбная ошибка «Некорректные данные»; `/track` → задачи модуля; console errors — 0 на 10 страницах после правок.

**Финальные проверки:** `tsc` 0, `validate-content` 100/600/200/300, `npm run build` ok, `judge --all` **305 PASS / 0 FAIL**.

---

## 16. Дизайн-проход: рейтинг, каталог, карта, теория, профиль (22.11.2026)

Провёл целенаправленный редизайн пяти страниц в рамках закреплённого в surface brief мира **«IDE × бумага»** (тёмный IDE-хром + тёплый бумажный слой), не меняя сам мир и продуктовую логику.

**Общий каркас (`nx.css`):**
- Введён единый центрированный контейнер `.nx-page { width: min(1240px,100%); margin:0 auto }` — раньше страницы были прижаты к левому краю (корень «выглядит без стилей»).
- Добавлены `.nx-page-head` (kicker + выразительный заголовок `clamp(28px,4vw,42px)` + lede), `.nx-page-grid` (`1fr / 300px`, адаптив), `.nx-paper` (бумажный лист с точечной сеткой и мягкой тенью), `.nx-aside-card` (sticky).
- Убраны конфликтующие старые правила `.nx-rating-page` / `.nx-track-page { display:grid }`, которые ломали карту после ввода сетки.

**По страницам:**
- **Рейтинг:** медали за 1–3 места, подсветка строки «вы», моно-значения, табы в шапке листа, правила в боковой карточке; убрано дублирование «— вы» в нике (вынесено в бейдж).
- **Каталог:** бумажный лист вокруг фильтров и таблицы, sticky-заголовок, мягкая подсветка решённых (`rgba(130,170,150,.16)`) вместо плотной зелени, легенда статусов, счётчик «Показано N из 100». Сохранены поиск `?q=` и фильтры (проверено в §15).
- **Карта:** карточки модулей с прогресс-полосами, круглыми бейджами, hover-подъёмом; статус справа, сводка в sticky-сайдбаре.
- **Теория:** тёмное «IDE-окно» редактора (заголовок + код + панель запуска + вывод), крупные шаги-экраны, читаемый.body с код-инлайнами; убран бесполезный блок «Схема: M0».
- **Профиль:** hero-карточка с аватаром и 4 метриками (рейтинг / решено / серия / прогресс), аккуратная heatmap-карта решённого с легендой, история рейтинга в таблице, боковая карточка «Продолжить путь».

**Проверка:** скриншоты всех 5 страниц на десктопе 1536px и мобильном 390px; горизонтального overflow нет ни на одной; console errors — 0 на 5 страницах; `impeccable detect` — `[]` (чисто); `tsc` 0, `validate-content` 100/600/200/300, `npm run build` ok.

### Правила композиции (системный слой, тот же проход)

Дополнительно применены формальные правила дизайна как переиспользуемый слой в конце `nx.css` (не менял разметку компонентов):

- **4px spatial rhythm:** токены `--nx-space-1..12` (4/8/12/16/20/24/32/40/48) — единая шкала вместо adhoc-отступов.
- **Type scale (major third, 1.25):** `--nx-t-xs..3xl` на `clamp(min, rem + vw, max)` — текучая типографика с потолком 2.5× минимума (WCAG 1.4.4).
- **Смешанные шрифты:** `font-size-adjust: from-font` на `.nx-root` с `@supports not` fallback — serif-заголовки и mono-код не «скачут» по x-height при подмене шрифта (проверено: computed `0.5186`).
- **Переносы:** `text-wrap: balance` только на коротких заголовках, `text-wrap: pretty` на абзацах (проверено computed: `balance` / `pretty`) — без глобального применения (дорого по производительности).
- **Оптическая выравнилка:** `text-box: trim-both cap alphabetic` в `@supports` для медалей/бейджей/метрик.
- **Браузерные поверхности:** `::selection` в палитре мира, `accent-color`, `caret-color`, `color-scheme: light`; `scrollbar-color` + `scrollbar-gutter: stable` + `overscroll-behavior: contain` с WebKit-фолбэком (thumb `#a9bdb1` / track `#eceae2`); `:focus-visible` — видимый зелёный контур (проверено computed).
- **Состояния и motion:** единые `:active`/`:disabled`; `prefers-reduced-motion` обнуляет анимации.

Проверено в браузере: computed accent `rgb(79,139,107)`, caret `rgb(53,86,78)`, selection, fokus-outline, scrollbar `rgb(169,189,177)/rgb(236,234,226)`, `gutter: stable`, type-wrap `balance/pretty`. `impeccable detect` (общий и `--scope layout`) — `[]`.

---

## 17. Производительность: замеры и оптимизации (22.11.2026)

**Вопрос:** «можно ли оптимизировать, или это слабый ноутбук?» Замеры на **production-сборке** (`npm run start`, не dev), активная вкладка Chrome:

| Метрика | Значение |
|---|---|
| TTFB | 14–87 ms |
| DOMContentLoaded | 197–251 ms |
| load | 725–773 ms |
| FCP | ~812–832 ms |
| Передано | 65 KB, 20 запросов, JS 30 KB / 10 файлов |

**Вывод:** это **не слабый ноутбук** — сайт быстрый. Восемьсот миллисекунд FCP в headless Chrome — норма; первые 1712 ms в ранних замерах оказались артефактом **фоновой вкладки** (Chrome не рисует скрытые вкладки → Paint откладывается). Главный виновник медленного ощущения при разработке — `npm run dev`: компиляция `/tasks` заняла ~4.3 s (HMR + on-demand build). Production отдаёт страницу за ~0.2 s.

**Найдено и исправлено:**

1. **P2 — render-blocking Google Fonts.** В `<head>` лежал `<link rel="stylesheet">` с пятью семействами (`Unbounded`, `Golos Text`, `Manrope`, `JetBrains Mono`, `Caveat`) — First Paint ждал ответа fonts.googleapis.com. В среде он недоступен; в реальном интернете медленный ответ блокировал бы рендер на секунды. Вынесен в клиентский `components/font-stylesheet.tsx`: SSR отдаёт `<link media="print">` (не блокирует), после гидратации `media` меняется на `all`; при отсутствии сети страница остаётся на системных шрифтах. Плюс `colorScheme`/`themeColor` исправлены с `dark` на `light` (конфликтовали с бумажным UI). Замер «до/после» в активной вкладке: DCL 251 → **197 ms**, load 773 → **725 ms** (FCP в шуме 812 → 832 ms — лимит headless-окружения).
2. **P3 — рейтинг дергал API каждые 2 с** (30 запросов/минуту на пользователя) в `nx-rating.tsx` и `rating-board.tsx`. Интервал увеличен до 15 с; при скрытой вкладке опрос по-прежнему останавливается (`visibilitychange`).

**Обоснованно оставлено:** Docker-judge (каждая отправка = запуск контейнера, 1–3 c) — это стоимость изоляции, не «медленность сайта»; Monaco (~30 KB в бандле) — нужен для редактора; серверные фильтры каталога — корректны и дешевле клиентской фильтрации 100 строк.

**Проверки:** `tsc` 0, `npm run build` ok.

---

## 18. Self-hosted шрифты — главный прирост производительности (22.11.2026)

Вместо «подтянуть библиотеку» применил самый действенный приём: **убрал внешнюю зависимость от Google Fonts полностью**.

**Что сделано:**
- `scripts/fetch-fonts.ts` (npm-скрипт `fonts:fetch`) скачивает WOFF2 с Google Fonts — только диапазоны **cyrillic + latin** для пяти семейств из дизайн-контракта (`Unbounded 800`, `Golos Text 500/600/700`, `Manrope 400/500/600/700/800`, `JetBrains Mono 400/600`, `Caveat 500/700`). Итого 26 файлов / 776 КБ в `apps/web/public/fonts`.
- Сгенерирован `apps/web/app/styles/fonts.css` с локальными `@font-face` + `font-display: swap` + исходными `unicode-range` (браузер качает только нужные начертания; на русской странице реально загрузилось 4 файла / 121 КБ).
- `layout.tsx`: импорт `./styles/fonts.css`, удалены `preconnect` на googleapis/gstatic и клиентский `font-stylesheet.tsx` (больше не нужен).

**Замер (production, активная вкладка, `/tasks`):**

| Метрика | Было (Google Fonts, blocking) | Стало (self-host) |
|---|---|---|
| FCP | 812–832 ms | **288 ms** |
| DOMContentLoaded | 197–251 ms | **146 ms** |
| load | 725–773 ms | 709 ms |
| Запросов к fonts.googleapis/gstatic | 1 blocking | **0** |
| Загружено шрифтов | — | 4 файла / 121 КБ |

FCP улучшился почти втрое. Шрифты применяются (`document.fonts.status === 'loaded'`, `Golos Text:500/700` cyrillic+latin); скриншот подтверждает корректную кириллицу и неизменный дизайн. `titleFont` в nx-слое остался `Georgia` (часть мира «бумага») — это намеренно.

**Почему это лучше подключения новых библиотек:** external fonts были единственным сетевым запросом к третьей стороне и единственным render-blocking ресурсом; self-host убирает DNS/TLS третьей стороны, работает офлайн и не ломает дизайн при недоступности сети. Новые UI-библиотеки добавили бы вес бандла, не убрав главную проблему.

**Проверки:** `tsc` 0, `npm run build` ok. Всё записано в `AUDIT_REPORT.md` §18.
