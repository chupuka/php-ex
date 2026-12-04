/**
 * Задачи 65–100: продолжение расширения M3–M7 до 100 задач.
 * Формат тот же, что в tasks-2.ts.
 */
import { classTemplate, fnTemplate, sol, t, type SeedTask } from "./types";

interface FnTask {
  id: number;
  module: string;
  title: string;
  difficulty: number;
  statement: string;
  signature: string;
  tests: Array<[unknown[], unknown, boolean?]>;
  hints: [string, string];
  solutions: Array<[string, string, string]>;
}

const fn = (spec: FnTask): SeedTask => ({
  id: spec.id,
  module: spec.module,
  title: spec.title,
  difficulty: spec.difficulty,
  statement: spec.statement,
  signature: spec.signature,
  template: fnTemplate(spec.signature),
  entrypoint: spec.signature.match(/function\s+(\w+)\s*\(/)?.[1] ?? "",
  tests: spec.tests.map(([input, expected, open]) => t(input, expected, open === true)),
  hints: spec.hints,
  solutions: spec.solutions.map(([title, body, note]) =>
    sol(title, `<?php\n${spec.signature} {\n${body}\n}\n`, note),
  ),
});

const specs: FnTask[] = [
  // ═══════════════ M3 · Функции и match (7) ═══════════════
  {
    id: 65, module: "M3", title: "Сумма аргументов", difficulty: 2,
    statement: "Верните сумму всех переданных целых чисел с помощью variadic-параметра `int ...$nums`.",
    signature: "function sumAll(int ...$nums): int",
    tests: [[[1, 2, 3], 6, true], [[], 0, true], [[5], 5], [[-1, 1, 10], 10], [[100, 200], 300], [[0, 0, 0], 0]],
    hints: ["`int ...$nums` собирает все аргументы в массив.", "`return array_sum($nums);`."],
    solutions: [["array_sum", "    return array_sum($nums);", "Встроенная сумма."], ["Цикл", "    $s = 0;\n    foreach ($nums as $n) $s += $n;\n    return $s;", "Явный цикл."], ["array_reduce", "    return array_reduce($nums, fn($a, $b) => $a + $b, 0);", "Свёртка."]],
  },
  {
    id: 66, module: "M3", title: "Проверка диапазона", difficulty: 2,
    statement: "Верните `true`, если `$x` находится в диапазоне `[$min, $max]` включительно.",
    signature: "function inRange(int $x, int $min, int $max): bool",
    tests: [[[5, 0, 10], true, true], [[0, 0, 10], true, true], [[-1, 0, 10], false], [[11, 0, 10], false], [[10, 0, 10], true], [[100, 50, 50], false]],
    hints: ["`return $x >= $min && $x <= $max;`", "Можно использовать `clamp()` (PHP 8.6) — сравнить результат с `$x`."],
    solutions: [["Условие", "    return $x >= $min && $x <= $max;", "Базовый вариант."], ["через clamp", "    return clamp($x, $min, $max) === $x;", "PHP 8.6."], ["через min/max", "    return max($min, min($x, $max)) === $x;", "Эквивалентно clamp."]],
  },
  {
    id: 67, module: "M3", title: "Повтор строки", difficulty: 2,
    statement: "Верните строку `$s`, повторённую `$n` раз подряд. Для `$n <= 0` верните пустую строку.",
    signature: "function repeatStr(string $s, int $n): string",
    tests: [[["ab", 3], "ababab", true], [["x", 1], "x", true], [["a", 0], ""], [["hi", -2], ""], [["", 5], ""], [["php", 2], "phpphp"]],
    hints: ["`str_repeat($s, $n)`.", "Не забудьте про `$n <= 0` — str_repeat сам вернёт ''."],
    solutions: [["str_repeat", "    return str_repeat($s, max(0, $n));", "Встроенная функция."], ["Цикл", "    $out = '';\n    for ($i = 0; $i < $n; $i++) $out .= $s;\n    return $out;", "Конкатенация в цикле."], ["implode", "    return $n <= 0 ? '' : implode('', array_fill(0, $n, $s));", "Через array_fill."]],
  },
  {
    id: 68, module: "M3", title: "Остаток по модулю", difficulty: 2,
    statement: "Верните остаток от деления `$a` на `$b` как неотрицательное число (нормализованный модуль). `$b > 0`.",
    signature: "function positiveMod(int $a, int $b): int",
    tests: [[[7, 3], 1, true], [[-7, 3], 2, true], [[0, 5], 0], [[-1, 5], 4], [[10, 5], 0], [[-12, 7], 2]],
    hints: ["В PHP `%` может быть отрицательным.", "`return (($a % $b) + $b) % $b;`."],
    solutions: [["Нормализация", "    return (($a % $b) + $b) % $b;", "Классический приём."], ["через abs", "    $r = $a % $b;\n    return $r < 0 ? $r + $b : $r;", "Явная проверка."], ["через floor", "    return $a - $b * (int) floor($a / $b);", "Математический модуль."]],
  },
  {
    id: 69, module: "M3", title: "Замена по карте", difficulty: 2,
    statement: "Замените в `$s` каждый символ согласно ассоциативному массиву `$map`. Не найденные символы остаются как есть.",
    signature: "function translate(string $s, array $map): string",
    tests: [[["abc", { a: "1", c: "3" }], "1b3", true], [["xyz", {}], "xyz", true], [["aaa", { a: "b" }], "bbb"], [["ab", { a: "" }], "b"], [["AB", { A: "a", B: "b" }], "ab"], [["", { a: "1" }], ""]],
    hints: ["`strtr($s, $map)` делает ровно это.", "Или `preg_replace_callback`."],
    solutions: [["strtr", "    return strtr($s, $map);", "Встроенная функция."], ["Цикл", "    $out = '';\n    foreach (str_split($s) as $ch) $out .= $map[$ch] ?? $ch;\n    return $out;", "Посимвольный обход."], ["array_map", "    return implode('', array_map(fn($ch) => $map[$ch] ?? $ch, str_split($s)));", "Функциональный стиль."]],
  },
  {
    id: 70, module: "M3", title: "Сдвиг слагаемого", difficulty: 3,
    statement: "Верните `$x + $a`, где `$a` — значение по умолчанию 5 (параметр `$x` обязателен). Функция демонстрирует работу с необязательными параметрами.",
    signature: "function addWithDefault(int $x, int $a = 5): int",
    tests: [[[3, 5], 8, true], [[0, 3], 3, true], [[1], 6], [[10, -2], 8], [[100], 105], [[-7], -2]],
    hints: ["Параметр по умолчанию пишется после обязательного: `int $a = 5`.", "`return $x + $a;`."],
    solutions: [["Прямая сумма", "    return $x + $a;", "Базовый вариант."], ["Через intermediate", "    $result = $x + $a;\n    return $result;", "С переменной."], ["С проверкой", "    return is_int($x) && is_int($a) ? $x + $a : 0;", "С проверкой типов."]],
  },
  {
    id: 71, module: "M3", title: "Кэширующий вызов: проверка ключа", difficulty: 3,
    statement: "Верните true, если `$n` встречается в массиве `$cache` хотя бы один раз. В решении используйте `array_key_exists` по ключам массива (аналог кэша).",
    signature: "function isCached(array $cache, int $n): bool",
    tests: [[[{ 1: 10, 3: 30 }, 3], true, true], [[{}, 5], false, true], [[{ 2: 20 }, 2], true], [[{ 1: 10 }, 5], false], [[{ 0: 0 }, 0], true], [[{ 7: 70 }, 7], true]],
    hints: ["`array_key_exists($n, $cache)`.", "Отличается от `isset()` для значений null."],
    solutions: [["array_key_exists", "    return array_key_exists($n, $cache);", "Проверка ключа."], ["isset", "    return isset($cache[$n]);", "Для не-null значений."], ["in_array", "    return in_array($n, array_keys($cache), true);", "По ключам кэша."]],
  },

  // ═══════════════ M4 · Массивы (7) ═══════════════
  {
    id: 72, module: "M4", title: "Уникальные значения", difficulty: 2,
    statement: "Верните массив уникальных элементов `$nums` в порядке первого появления.",
    signature: "function uniqueValues(array $nums): array",
    tests: [[[[3, 1, 3, 2, 1]], [3, 1, 2], true], [[[1, 1, 1]], [1], true], [[[5, 4, 3]], [5, 4, 3]], [[[]], []], [[[0, 0, 1]], [0, 1]], [[["a", "b", "a"]], ["a", "b"]]],
    hints: ["`array_unique` сохраняет ключи — вызовите `array_values`.", "Или ведите `$seen` по ключам массива."],
    solutions: [["array_unique", "    return array_values(array_unique($nums));", "Встроенная функция."], ["Через seen", "    $seen = []; $out = [];\n    foreach ($nums as $n) {\n        if (!isset($seen[$n])) { $seen[$n] = true; $out[] = $n; }\n    }\n    return $out;", "O(n)."], ["array_flip", "    return array_keys(array_flip($nums));", "Для скалярных значений."]],
  },
  {
    id: 73, module: "M4", title: "Пересечение массивов", difficulty: 2,
    statement: "Верните элементы, присутствующие в обоих массивах, без дубликатов и в порядке первого массива.",
    signature: "function intersectArrays(array $a, array $b): array",
    tests: [[[[1, 2, 3], [2, 3, 4]], [2, 3], true], [[[1, 2], [3, 4]], [], true], [[[3, 2, 1], [1, 3]], [3, 1]], [[[], [1]], []], [[[1, 1, 2], [1]], [1]], [[["a", "b"], ["b"]], ["b"]]],
    hints: ["`array_intersect($a, $b)` сохраняет ключи.", "`array_values(array_intersect(...))`."],
    solutions: [["array_intersect", "    return array_values(array_unique(array_intersect($a, $b)));", "Встроенная функция."], ["array_filter", "    $set = array_flip($b);\n    return array_values(array_unique(array_filter($a, fn($x) => isset($set[$x]))));", "Через множество."], ["Цикл", "    $out = [];\n    foreach ($a as $x) if (in_array($x, $b, true) && !in_array($x, $out, true)) $out[] = $x;\n    return $out;", "Прямой перебор."]],
  },
  {
    id: 74, module: "M4", title: "Разность массивов", difficulty: 2,
    statement: "Верните элементы `$a`, которых нет в `$b`, без дубликатов, в порядке `$a`.",
    signature: "function diffArrays(array $a, array $b): array",
    tests: [[[[1, 2, 3], [2]], [1, 3], true], [[[1, 2], []], [1, 2], true], [[[1, 2, 3], [1, 2, 3]], []], [[[], [1]], []], [[[1, 1, 2], [2]], [1]], [[["a", "b"], ["b"]], ["a"]]],
    hints: ["`array_diff($a, $b)` сохраняет ключи.", "`array_values(array_diff(...))`."],
    solutions: [["array_diff", "    return array_values(array_unique(array_diff($a, $b)));", "Встроенная функция."], ["array_filter", "    $set = array_flip($b);\n    return array_values(array_unique(array_filter($a, fn($x) => !isset($set[$x]))));", "Через множество."], ["Цикл", "    $out = [];\n    foreach ($a as $x) if (!in_array($x, $b, true) && !in_array($x, $out, true)) $out[] = $x;\n    return $out;", "Прямой перебор."]],
  },
  {
    id: 75, module: "M4", title: "Группировка по ключу", difficulty: 3,
    statement: "Сгруппируйте массив ассоциативных массивов по значению поля `$field`. Ключи результата — значения поля, значения — списки строк.",
    signature: "function groupBy(array $rows, string $field): array",
    tests: [[[[{ city: "Москва", name: "Аня" }, { city: "Казань", name: "Бор" }, { city: "Москва", name: "Вика" }], "city"], { "Москва": ["Аня", "Вика"], "Казань": ["Бор"] }, true], [[[], "city"], [], true], [[[{ city: "X", name: "a" }], "city"], { X: ["a"] }], [[[{ k: 1, name: "a" }, { k: 1, name: "b" }], "k"], { 1: ["a", "b"] }], [[[{ city: "A", name: "x" }], "city"], { A: ["x"] }], [[[{ city: "B", name: "y" }], "city"], { B: ["y"] }]],
    hints: ["Для каждой строки: `$out[$row[$field]][] = $row['name'];`", "Ключи собираются автоматически."],
    solutions: [["foreach", "    $out = [];\n    foreach ($rows as $row) $out[$row[$field]][] = $row['name'];\n    return $out;", "Прямая группировка."], ["array_reduce", "    return array_reduce($rows, function ($acc, $row) use ($field) {\n        $acc[$row[$field]][] = $row['name'];\n        return $acc;\n    }, []);", "Через свёртку."], ["Через array_column", "    $groups = array_column($rows, $field, 'name');\n    $out = [];\n    foreach ($groups as $name => $group) $out[$group][] = $name;\n    return $out;", "Через array_column."]],
  },
  {
    id: 76, module: "M4", title: "Сумма по полю", difficulty: 2,
    statement: "Верните сумму значений поля `$field` во всех строках `$rows`. Пустой массив даёт 0.",
    signature: "function sumField(array $rows, string $field): int",
    tests: [[[[{ amount: 10 }, { amount: 20 }], "amount"], 30, true], [[[], "amount"], 0, true], [[[{ amount: 5 }], "amount"], 5], [[[{ amount: -3 }, { amount: 3 }], "amount"], 0], [[[{ amount: 100 }], "amount"], 100], [[[{ amount: 7 }], "amount"], 7]],
    hints: ["`array_sum(array_column($rows, $field))`.", "Или цикл с аккумулятором."],
    solutions: [["array_column", "    return array_sum(array_column($rows, $field));", "Коротко."], ["Цикл", "    $s = 0;\n    foreach ($rows as $row) $s += $row[$field];\n    return $s;", "Явный цикл."], ["array_reduce", "    return array_reduce($rows, fn($a, $r) => $a + $r[$field], 0);", "Свёртка."]],
  },
  {
    id: 77, module: "M4", title: "Хвост массива", difficulty: 2,
    statement: "Верните последние `$n` элементов массива `$items` в исходном порядке. Для `$n <= 0` верните пустой массив.",
    signature: "function tail(array $items, int $n): array",
    tests: [[[[1, 2, 3, 4], 2], [3, 4], true], [[[1, 2, 3], 0], [], true], [[[1, 2, 3], 5], [1, 2, 3]], [[[], 3], []], [[[1], 1], [1]], [[[1, 2], -1], []]],
    hints: ["`array_slice($items, -$n)` для `$n > 0`.", "Для `$n > count` вернётся весь массив."],
    solutions: [["array_slice", "    return $n <= 0 ? [] : array_slice($items, -$n);", "Встроенная функция."], ["array_splice", "    return $n <= 0 ? [] : array_slice($items, max(0, count($items) - $n));", "Через длину."], ["Цикл", "    $out = [];\n    for ($i = max(0, count($items) - $n); $i < count($items); $i++) $out[] = $items[$i];\n    return $out;", "Явный цикл."]],
  },
  {
    id: 78, module: "M4", title: "Перестановка ключ-значение", difficulty: 2,
    statement: "Поменяйте местами ключи и значения ассоциативного массива. Значения уникальны.",
    signature: "function flipMap(array $map): array",
    tests: [[[{ a: 1, b: 2 },], { 1: "a", 2: "b" }, true], [[{},], [], true], [[{ x: 10 },], { 10: "x" }], [[{ a: 0 },], ["a"]], [[{ k: "v" },], { v: "k" }], [[{ one: 1, two: 2 },], { 1: "one", 2: "two" }]],
    hints: ["`array_flip($map)`.", "Значения должны быть int или string."],
    solutions: [["array_flip", "    return array_flip($map);", "Встроенная функция."], ["Цикл", "    $out = [];\n    foreach ($map as $k => $v) $out[$v] = $k;\n    return $out;", "Явный обход."], ["array_combine", "    return array_combine(array_values($map), array_keys($map));", "Через combine."]],
  },

  // ═══════════════ M5 · Строки и regex (7) ═══════════════
  {
    id: 79, module: "M5", title: "Заглавная буква", difficulty: 2,
    statement: "Верните `$s` с первой буквой в верхнем регистре, остальные — без изменений.",
    signature: "function upperFirst(string $s): string",
    tests: [[["привет"], "Привет", true], [["hello"], "Hello", true], [[""], ""], [["aBC"], "ABC"], [["9lives"], "9lives"], [["ёлка"], "Ёлка"]],
    hints: ["`mb_strtoupper(mb_substr($s, 0, 1)) . mb_substr($s, 1)`.", "`ucfirst()` работает только с ASCII."],
    solutions: [["mb_*", "    return mb_strtoupper(mb_substr($s, 0, 1)) . mb_substr($s, 1);", "Корректно для UTF-8."], ["ucfirst + mb", "    return mb_strtoupper(mb_substr($s, 0, 1, 'UTF-8'), 'UTF-8') . mb_substr($s, 1, null, 'UTF-8');", "Корректно для кириллицы."], ["preg_replace_callback", "    return preg_replace_callback('/^./u', fn($m) => mb_strtoupper($m[0], 'UTF-8'), $s) ?? $s;", "Через regex с колбэком (упрощённо)."]],
  },
  {
    id: 80, module: "M5", title: "Обрезка пробелов", difficulty: 2,
    statement: "Уберите пробельные символы с обоих концов строки `$s`. Пустая строка остаётся пустой.",
    signature: "function stripEdges(string $s): string",
    tests: [[["  hi  "], "hi", true], [["\t x \n"], "x", true], [[""], ""], [["   "], ""], [["a b"], "a b"], [[" x "], "x"]],
    hints: ["`trim($s)`.", "Для UTF-8 пробелов — `preg_replace('/^\\s+|\\s+$/u', '', $s)`."],
    solutions: [["trim", "    return trim($s);", "Базовый вариант."], ["preg_replace", "    return preg_replace('/^\\s+|\\s+$/u', '', $s) ?? '';", "С Unicode."], ["через ltrim+rtrim", "    return rtrim(ltrim($s));", "Два вызова."]],
  },
  {
    id: 81, module: "M5", title: "Только цифры", difficulty: 2,
    statement: "Верните строку, содержащую только цифры из `$s`, в порядке появления.",
    signature: "function digitsOnly(string $s): string",
    tests: [[["a1b2c3"], "123", true], [["abc"], "", true], [["-42"], "42"], [["x0y"], "0"], [["12 34"], "1234"], [[""], ""]],
    hints: ["`preg_replace('/\\D/', '', $s)`.", "Или `preg_match_all('/\\d/', ...)` + implode."],
    solutions: [["preg_replace", "    return preg_replace('/\\D/', '', $s) ?? '';", "Убираем не-цифры."], ["preg_match_all", "    preg_match_all('/\\d/', $s, $m);\n    return implode('', $m[0]);", "Собираем цифры."], ["filter", "    return implode('', array_filter(str_split($s), 'ctype_digit'));", "Через ctype_digit."]],
  },
  {
    id: 82, module: "M5", title: "Число слов", difficulty: 2,
    statement: "Верните количество слов в `$s` — последовательностей непробельных символов.",
    signature: "function wordCount(string $s): int",
    tests: [[["one two three"], 3, true], [[""], 0, true], [["   "], 0], [["hello"], 1], [[" a  b "], 2], [["раз два три"], 3]],
    hints: ["`preg_match_all('/\\S+/u', $s, $m)` вернёт счётчик.", "Или `count(preg_split('/\\s+/', trim($s)))` с проверкой пустоты."],
    solutions: [["preg_match_all", "    return preg_match_all('/\\S+/u', $s);", "Счётчик совпадений."], ["mb preg_match_all", "    return preg_match_all('/\\S+/u', $s);", "Корректно для кириллицы."], ["preg_split", "    $s = trim($s);\n    return $s === '' ? 0 : count(preg_split('/\\s+/u', $s));", "Через разбиение."]],
  },
  {
    id: 83, module: "M5", title: "Маска email", difficulty: 3,
    statement: "Скройте локальную часть email, оставив первую и последнюю буквы: `user@example.com` → `u**r@example.com`. Если локальная часть короче 2 символов — не меняйте.",
    signature: "function maskEmail(string $email): string",
    tests: [[["user@example.com"], "u**r@example.com", true], [["a@b.com"], "a@b.com", true], [["ab@example.com"], "ab@example.com"], [["abc@example.com"], "a*c@example.com"], [["john.doe@mail.ru"], "j******e@mail.ru"], [["x@x"], "x@x"]],
    hints: ["Разделите по `@`: `explode('@', $email, 2)`.", "`str_repeat('*', strlen($local) - 2)`."],
    solutions: [["explode", "    [$local, $domain] = explode('@', $email, 2) + [1 => ''];\n    if (strlen($local) < 2) return $email;\n    return $local[0] . str_repeat('*', strlen($local) - 2) . $local[strlen($local) - 1] . '@' . $domain;", "Прямой разбор."], ["preg_replace_callback", "    return preg_replace_callback('/^([^@]+)(@.*)$/', function ($m) {\n        $local = $m[1];\n        if (strlen($local) < 2) return $m[0];\n        return $local[0] . str_repeat('*', strlen($local) - 2) . $local[strlen($local) - 1] . $m[2];\n    }, $email) ?? $email;", "Через регулярку с колбэком."], ["substr", "    $at = strpos($email, '@');\n    if ($at === false || $at < 2) return $email;\n    return $email[0] . str_repeat('*', $at - 2) . $email[$at - 1] . substr($email, $at);", "Через позицию @."]],
  },
  {
    id: 84, module: "M5", title: "Камелизация", difficulty: 3,
    statement: "Преобразуйте строку со словами через дефис в camelCase: `hello-world` → `helloWorld`.",
    signature: "function toCamel(string $s): string",
    tests: [[["hello-world"], "helloWorld", true], [["foo-bar-baz"], "fooBarBaz", true], [["single"], "single"], [[""], ""], [["a-b"], "aB"], [["PHP-ex"], "phpEx"]],
    hints: ["`preg_replace_callback('/-.', ...)` с `strtoupper`.", "Сначала `strtolower`, потом камелизация."],
    solutions: [["preg_replace_callback", "    $s = strtolower($s);\n    return preg_replace_callback('/-./', fn($m) => strtoupper($m[0][1]), $s) ?? $s;", "Регулярка с колбэком."], ["explode+implode", "    $parts = explode('-', strtolower($s));\n    $first = array_shift($parts);\n    return $first . implode('', array_map('ucfirst', $parts));", "Через массив."], ["ucwords", "    return lcfirst(str_replace(' ', '', ucwords(str_replace('-', ' ', strtolower($s)))));", "Через ucwords."]],
  },
  {
    id: 85, module: "M5", title: "Проверка ISO-даты", difficulty: 3,
    statement: "Верните `true`, если `$s` имеет формат `ГГГГ-ММ-ДД` (ровно 4-2-2 цифры). Содержимое даты не проверяется.",
    signature: "function isDateShape(string $s): bool",
    tests: [[["2026-11-21"], true, true], [["2026-1-21"], false, true], [["abcd-ef-gh"], false], [["2026-11-21x"], false], [["0000-00-00"], true], [["2026-12-31"], true]],
    hints: ["`preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $s) === 1`.", "Якоря `^` и `$` обязательны."],
    solutions: [["regex", "    return preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $s) === 1;", "Базовый вариант."], ["ctype", "    $p = explode('-', $s);\n    return count($p) === 3 && strlen($p[0]) === 4 && strlen($p[1]) === 2 && strlen($p[2]) === 2\n        && ctype_digit($p[0]) && ctype_digit($p[1]) && ctype_digit($p[2]);", "Без регулярок."], ["DateTime", "    return preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $s) === 1 && false !== date_create_from_format('!Y-m-d', $s);", "С проверкой даты."]],
  },
];

export const TASKS_3: SeedTask[] = specs.map(fn);
