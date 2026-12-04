/**
 * Генератор контента задач 46–100 (расширение M0–M7 до 100 задач).
 * Каждая задача: 6 тестов (2 открытых), 2 подсказки, 3 эталона.
 * Для краткости эталоны заданы телом функции — обёртка добавляется автоматически.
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
  /** [заголовок, тело, примечание] — тело вставляется в сигнатуру. */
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
  // ═══════════════ M0 · Первый скрипт (6) ═══════════════
  {
    id: 46, module: "M0", title: "Привет по имени", difficulty: 1,
    statement: "Верните строку вида `Привет, <name>!`, где `<name>` — значение аргумента `$name`.",
    signature: "function greetName(string $name): string",
    tests: [[["Аня"], "Привет, Аня!", true], [["Борис"], "Привет, Борис!", true], [[""], "Привет, !"], [["Вика"], "Привет, Вика!"], [["a"], "Привет, a!"], [["Ёж"], "Привет, Ёж!"]],
    hints: ["Интерполяция работает в двойных кавычках: `\"Привет, $name!\"`.", "Или конкатенация: `'Привет, ' . $name . '!'`."],
    solutions: [["Интерполяция", "    return \"Привет, $name!\";", "Двойные кавычки раскрывают переменную."], ["Конкатенация", "    return 'Привет, ' . $name . '!';", "То же через `.`."], ["Через sprintf", "    return sprintf('Привет, %s!', $name);", "Форматирование строки."]],
  },
  {
    id: 47, module: "M0", title: "Тройной размер", difficulty: 1,
    statement: "Верните произведение `$n` на 3.",
    signature: "function triple(int $n): int",
    tests: [[[1], 3, true], [[0], 0, true], [[-4], -12], [[10], 30], [[7], 21], [[100], 300]],
    hints: ["Оператор умножения — `*`.", "`return $n * 3;`."],
    solutions: [["Умножение", "    return $n * 3;", "Базовый вариант."], ["Через сложение", "    return $n + $n + $n;", "Эквивалентно."], ["Через промежуточную переменную", "    $x = $n * 3;\n    return $x;", "С промежуточной переменной."]],
  },
  {
    id: 48, module: "M0", title: "Остаток от деления на 10", difficulty: 1,
    statement: "Верните последнюю цифру числа `$n` (остаток от деления на 10). Для отрицательных чисел верните остаток по правилам PHP.",
    signature: "function lastDigit(int $n): int",
    tests: [[[123], 3, true], [[7], 7, true], [[100], 0], [[-123], -3], [[0], 0], [[98765], 5]],
    hints: ["Оператор `%` даёт остаток.", "`return $n % 10;`."],
    solutions: [["Остаток", "    return $n % 10;", "Просто и быстро."], ["Через intdiv", "    return $n - intdiv($n, 10) * 10;", "Эквивалентно для целых."], ["Через abs", "    return abs($n) % 10 * ($n < 0 ? -1 : 1);", "Явный знак."]],
  },
  {
    id: 49, module: "M0", title: "Половина числа", difficulty: 1,
    statement: "Верните половину `$n` как `float` (даже для чётного числа).",
    signature: "function half(int $n): float",
    tests: [[[10], 5.0, true], [[3], 1.5, true], [[0], 0.0], [[-7], -3.5], [[1], 0.5], [[100], 50.0]],
    hints: ["Деление `/` всегда возвращает float.", "`return $n / 2;`."],
    solutions: [["Деление", "    return $n / 2;", "PHP вернёт float."], ["Через 2.0", "    return $n / 2.0;", "Явный float."], ["Умножение на 0.5", "    return $n * 0.5;", "Тот же результат."]],
  },
  {
    id: 50, module: "M0", title: "Объединение двух строк", difficulty: 1,
    statement: "Верните `$a` и `$b`, объединённые через пробел.",
    signature: "function joinWithSpace(string $a, string $b): string",
    tests: [[["привет", "мир"], "привет мир", true], [["a", "b"], "a b", true], [["", "x"], " x"], [["x", ""], "x "], [["1", "2"], "1 2"], [["PHP", "8.6"], "PHP 8.6"]],
    hints: ["Конкатенация: `$a . ' ' . $b`.", "Можно использовать `implode(' ', [$a, $b])`."],
    solutions: [["Конкатенация", "    return $a . ' ' . $b;", "Базовый вариант."], ["Через implode", "    return implode(' ', [$a, $b]);", "Через массив."], ["Интерполяция", "    return \"$a $b\";", "Двойные кавычки."]],
  },
  {
    id: 51, module: "M0", title: "Квадрат числа", difficulty: 1,
    statement: "Верните квадрат целого `$n`.",
    signature: "function square(int $n): int",
    tests: [[[3], 9, true], [[0], 0, true], [[-4], 16], [[10], 100], [[1], 1], [[7], 49]],
    hints: ["Умножьте число само на себя.", "Или используйте `$n ** 2`."],
    solutions: [["Умножение", "    return $n * $n;", "Классика."], ["Степень", "    return $n ** 2;", "Оператор `**`."], ["Через pow", "    return (int) pow($n, 2);", "Функция pow."]],
  },

  // ═══════════════ M1 · Типы и операторы (7) ═══════════════
  {
    id: 52, module: "M1", title: "Максимум из двух", difficulty: 1,
    statement: "Верните большее из двух целых чисел.",
    signature: "function maxTwo(int $a, int $b): int",
    tests: [[[3, 7], 7, true], [[10, 2], 10, true], [[-1, -5], -1], [[0, 0], 0], [[5, 5], 5], [[-3, 4], 4]],
    hints: ["Условный оператор: `$a > $b ? $a : $b`.", "Или встроенная `max($a, $b)`."],
    solutions: [["max()", "    return max($a, $b);", "Встроенная функция."], ["Тернарный", "    return $a > $b ? $a : $b;", "Условный оператор."], ["If", "    if ($a > $b) return $a;\n    return $b;", "Явная проверка."]],
  },
  {
    id: 53, module: "M1", title: "Минимум из трёх", difficulty: 1,
    statement: "Верните наименьшее из трёх целых чисел.",
    signature: "function minThree(int $a, int $b, int $c): int",
    tests: [[[5, 2, 9], 2, true], [[-1, -5, 0], -5, true], [[3, 3, 1], 1], [[0, 0, 0], 0], [[10, 20, 30], 10], [[-2, 3, -10], -10]],
    hints: ["`min($a, $b, $c)` принимает любое число аргументов.", "Или `min($a, min($b, $c))`."],
    solutions: [["min()", "    return min($a, $b, $c);", "Встроенная функция."], ["Вложенный min", "    return min(min($a, $b), $c);", "Два вызова."], ["Через sort", "    $x = [$a, $b, $c];\n    sort($x);\n    return $x[0];", "Сортировка массива."]],
  },
  {
    id: 54, module: "M1", title: "Абсолютная величина", difficulty: 1,
    statement: "Верните модуль целого числа (без знака). Не используйте `abs()`.",
    signature: "function absolute(int $n): int",
    tests: [[[-5], 5, true], [[7], 7, true], [[0], 0], [[-1], 1], [[100], 100], [[-100], 100]],
    hints: ["Если число отрицательное — умножьте на -1.", "`return $n < 0 ? -$n : $n;`."],
    solutions: [["Тернарный", "    return $n < 0 ? -$n : $n;", "Базовый вариант."], ["Умножение на знак", "    return $n * ($n < 0 ? -1 : 1);", "Через знак."], ["Через abs", "    return abs($n);", "Хотя условие запрещает — для сравнения."]],
  },
  {
    id: 55, module: "M1", title: "Чётное или нечётное строкой", difficulty: 1,
    statement: "Верните строку `even` для чётного `$n` и `odd` для нечётного.",
    signature: "function parity(int $n): string",
    tests: [[[4], "even", true], [[3], "odd", true], [[0], "even"], [[-2], "even"], [[-3], "odd"], [[101], "odd"]],
    hints: ["Проверьте остаток: `$n % 2 === 0`.", "Тернарный оператор вернёт строку."],
    solutions: [["Тернарный", "    return $n % 2 === 0 ? 'even' : 'odd';", "Коротко."], ["If", "    if ($n % 2 === 0) return 'even';\n    return 'odd';", "Явная проверка."], ["Через массив", "    return ['even', 'odd'][$n & 1];", "Побитовый вариант."]],
  },
  {
    id: 56, module: "M1", title: "Перевод секунд в минуты", difficulty: 1,
    statement: "Верните целое число полных минут в `$seconds` (без остатка).",
    signature: "function toMinutes(int $seconds): int",
    tests: [[[60], 1, true], [[59], 0, true], [[120], 2], [[61], 1], [[0], 0], [[3599], 59]],
    hints: ["Одна минута — 60 секунд.", "`intdiv($seconds, 60)`."],
    solutions: [["intdiv", "    return intdiv($seconds, 60);", "Целочисленное деление."], ["Через приведение", "    return (int) ($seconds / 60);", "Приведение float к int."], ["Через вычитание остатка", "    return ($seconds - $seconds % 60) / 60;", "Явно убираем остаток."]],
  },
  {
    id: 57, module: "M1", title: "Округление до ближайшего целого", difficulty: 2,
    statement: "Верните `$x`, округлённое до ближайшего целого как `int` (половина вверх).",
    signature: "function roundInt(float $x): int",
    tests: [[[1.4], 1, true], [[1.6], 2, true], [[-1.4], -1], [[2.5], 3], [[-2.5], -3], [[0.0], 0]],
    hints: ["`round($x)` возвращает float — приведите к int.", "Режим по умолчанию `PHP_ROUND_HALF_UP`."],
    solutions: [["round", "    return (int) round($x);", "Округление до ближайшего."], ["round+режим", "    return (int) round($x, 0, PHP_ROUND_HALF_UP);", "Явно задан режим."], ["round (явный HALF_UP)", "    return (int) round($x, 0, PHP_ROUND_HALF_UP);", "Для неотрицательных."]],
  },
  {
    id: 58, module: "M1", title: "Логическое И трёх условий", difficulty: 1,
    statement: "Верните `true`, только если все три аргумента равны `true`.",
    signature: "function allTrue(bool $a, bool $b, bool $c): bool",
    tests: [[[true, true, true], true, true], [[true, false, true], false, true], [[false, false, false], false], [[true, true, false], false], [[false, true, true], false], [[true, true, true], true]],
    hints: ["Оператор `&&`.", "`return $a && $b && $c;`."],
    solutions: [["&&", "    return $a && $b && $c;", "Логическое И."], ["Через count", "    return count(array_filter([$a, $b, $c])) === 3;", "Через массив."], ["Вложенный if", "    if (!$a) return false;\n    if (!$b) return false;\n    return $c;", "Ранний выход."]],
  },

  // ═══════════════ M2 · Условия и циклы (6) ═══════════════
  {
    id: 59, module: "M2", title: "Классификация числа", difficulty: 2,
    statement: "Верните `negative` для отрицательного `$n`, `zero` для нуля и `positive` для положительного.",
    signature: "function signLabel(int $n): string",
    tests: [[[-5], "negative", true], [[0], "zero", true], [[7], "positive"], [[-1], "negative"], [[100], "positive"], [[-100], "negative"]],
    hints: ["Цепочка `if / elseif / else` — сначала проверьте знак.", "Можно использовать `<=>`: `($n <=> 0)`."],
    solutions: [["If", "    if ($n < 0) return 'negative';\n    if ($n > 0) return 'positive';\n    return 'zero';", "Явные условия."], ["через <=>", "    return match ($n <=> 0) { -1 => 'negative', 0 => 'zero', 1 => 'positive' };", "Сравнение с нулём."], ["Тернары", "    return $n < 0 ? 'negative' : ($n > 0 ? 'positive' : 'zero');", "Вложенные тернары."]],
  },
  {
    id: 60, module: "M2", title: "Сумма нечётных до N", difficulty: 2,
    statement: "Верните сумму нечётных чисел от 1 до `$n` включительно. Для `$n < 1` верните 0.",
    signature: "function sumOdd(int $n): int",
    tests: [[[5], 9, true], [[1], 1, true], [[6], 9], [[0], 0], [[-3], 0], [[10], 25]],
    hints: ["Цикл `for ($i = 1; $i <= $n; $i += 2)`.", "Сумма первых k нечётных = k², где k = intdiv($n + 1, 2)."],
    solutions: [["Цикл", "    $sum = 0;\n    for ($i = 1; $i <= $n; $i += 2) $sum += $i;\n    return $sum;", "Понятный вариант."], ["Формула", "    if ($n < 1) return 0;\n    $k = intdiv($n + 1, 2);\n    return $k * $k;", "O(1) через формулу."], ["array_sum", "    return $n < 1 ? 0 : array_sum(range(1, $n, 2));", "Через range."]],
  },
  {
    id: 61, module: "M2", title: "Произведение 1..N (факториал)", difficulty: 2,
    statement: "Верните факториал `$n` (произведение целых от 1 до `$n`). Для `$n = 0` верните 1. `$n` не превышает 10.",
    signature: "function factorial(int $n): int",
    tests: [[[5], 120, true], [[0], 1, true], [[1], 1], [[3], 6], [[7], 5040], [[10], 3628800]],
    hints: ["Рекурсия: `n * factorial(n - 1)` с базой `n <= 1`.", "Или итерация: `$result = 1; for (...) $result *= $i;`."],
    solutions: [["Цикл", "    $r = 1;\n    for ($i = 2; $i <= $n; $i++) $r *= $i;\n    return $r;", "Итеративно."], ["Рекурсия", "    return $n <= 1 ? 1 : $n * factorial($n - 1);", "Классическая рекурсия."], ["array_product", "    return $n <= 1 ? 1 : (int) array_product(range(2, $n));", "Через range."]],
  },
  {
    id: 62, module: "M2", title: "Первые N чисел Фибоначчи", difficulty: 2,
    statement: "Верните массив из первых `$n` чисел Фибоначчи, начиная с 0, 1. Для `$n = 0` верните пустой массив.",
    signature: "function fibSeries(int $n): array",
    tests: [[[5], [0, 1, 1, 2, 3], true], [[0], [], true], [[1], [0]], [[2], [0, 1]], [[7], [0, 1, 1, 2, 3, 5, 8]], [[3], [0, 1, 1]]],
    hints: ["Заведите `$a = 0, $b = 1`, на каждой итерации добавляйте `$a` и сдвигайте `[$a, $b] = [$b, $a + $b]`.", "`$n` не больше 10 — цикл подойдёт."],
    solutions: [["Цикл", "    $out = [];\n    [$a, $b] = [0, 1];\n    for ($i = 0; $i < $n; $i++) {\n        $out[] = $a;\n        [$a, $b] = [$b, $a + $b];\n    }\n    return $out;", "Итеративно."], ["через индексы", "    $f = [0, 1];\n    for ($i = 2; $i < $n; $i++) $f[$i] = $f[$i - 1] + $f[$i - 2];\n    return array_slice($f, 0, $n);", "Через массив."], ["Рекурсия", "    if ($n === 0) return [];\n    if ($n === 1) return [0];\n    $prev = fibSeries($n - 1);\n    $k = count($prev);\n    $prev[] = $prev[$k - 1] + ($k >= 2 ? $prev[$k - 2] : 1);\n    return $prev;", "Рекурсивно (медленнее)."]],
  },
  {
    id: 63, module: "M2", title: "Делители числа", difficulty: 2,
    statement: "Верните возрастающий список всех положительных делителей `$n` (включая 1 и само число).",
    signature: "function divisors(int $n): array",
    tests: [[[6], [1, 2, 3, 6], true], [[1], [1], true], [[7], [1, 7]], [[12], [1, 2, 3, 4, 6, 12]], [[9], [1, 3, 9]], [[4], [1, 2, 4]]],
    hints: ["Пройдите `for ($i = 1; $i <= $n; $i++)` и проверьте `$n % $i === 0`.", "Результат уже будет отсортирован."],
    solutions: [["Цикл", "    $out = [];\n    for ($i = 1; $i <= $n; $i++) {\n        if ($n % $i === 0) $out[] = $i;\n    }\n    return $out;", "Простой перебор."], ["До корня", "    $small = $big = [];\n    for ($i = 1; $i * $i <= $n; $i++) {\n        if ($n % $i === 0) {\n            $small[] = $i;\n            if ($i !== intdiv($n, $i)) $big[] = intdiv($n, $i);\n        }\n    }\n    return array_merge($small, array_reverse($big));", "O(√n)."], ["array_filter", "    return array_values(array_filter(range(1, $n), fn($i) => $n % $i === 0));", "Функциональный стиль."]],
  },
  {
    id: 64, module: "M2", title: "Количество цифр", difficulty: 2,
    statement: "Верните количество цифр в десятичной записи `$n` (для отрицательных — без знака).",
    signature: "function digitCount(int $n): int",
    tests: [[[12345], 5, true], [[0], 1, true], [[-42], 2], [[7], 1], [[1000], 4], [[-1], 1]],
    hints: ["`strlen((string) abs($n))`.", "Или циклически делите на 10, пока число не станет нулём."],
    solutions: [["strlen", "    return strlen((string) abs($n));", "Через строку."], ["Цикл", "    $n = abs($n);\n    $c = 1;\n    while ($n >= 10) { $n = intdiv($n, 10); $c++; }\n    return $c;", "Без строк."], ["log10", "    return $n === 0 ? 1 : (int) floor(log10(abs($n))) + 1;", "Через логарифм."]],
  },
];

export const TASKS_2: SeedTask[] = specs.map(fn);
