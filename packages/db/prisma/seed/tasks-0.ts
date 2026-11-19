import { classTemplate, fnTemplate, sol, t, type SeedTask } from "./types";

/** ID 1–20: модули M0–M4. Контент author-generated по PRD §5.3/§5.4. */
export const TASKS_0: SeedTask[] = [
  {
    id: 1, module: "M0", title: "Hello, PHP", difficulty: 1,
    statement: "Верните строку `Hello, PHP!` ровно в таком виде. Аргументов у функции нет — judge шесть раз вызовет её без параметров.",
    signature: "function hello(): string", template: fnTemplate("function hello(): string"), entrypoint: "hello",
    tests: [0, 1, 2, 3, 4, 5].map((i) => t([], "Hello, PHP!", i < 2)),
    hints: [
      "Строки в PHP можно записывать в одинарных или двойных кавычках. Возврат — через `return`.",
      "Достаточно одной строки: `return 'Hello, PHP!';`. Никаких `echo` — judge сравнивает возвращённое значение.",
    ],
    solutions: [
      sol("Прямой возврат", "<?php\nfunction hello(): string {\n    return 'Hello, PHP!';\n}\n", " Самый короткий и понятный вариант."),
      sol("Через константу", "<?php\nconst GREETING = 'Hello, PHP!';\nfunction hello(): string {\n    return GREETING;\n}\n", "Подходит, если приветствие используется в нескольких местах."),
      sol("Через pipe (8.5)", "<?php\nfunction hello(): string {\n    return 'Hello, PHP!' |> htmlspecialchars(...);\n}\n", "Демонстрирует pipe-оператор PHP 8.5, результат совпадает."),
    ],
  },
  {
    id: 2, module: "M0", title: "Сумма двух", difficulty: 1,
    statement: "Верните сумму целых `$a` и `$b`. Отрицательные числа и ноль допустимы.",
    signature: "function add(int $a, int $b): int", template: fnTemplate("function add(int $a, int $b): int"), entrypoint: "add",
    tests: [
      t([1, 2], 3, true), t([0, 0], 0, true), t([-5, 3], -2), t([100, 250], 350), t([-7, -8], -15), t([0, 42], 42),
    ],
    hints: ["Оператор `+` складывает целые числа.", "Просто `return $a + $b;` — PHP сам вернёт int при strict-типизации в harness."],
    solutions: [
      sol("Прямая сумма", "<?php\nfunction add(int $a, int $b): int {\n    return $a + $b;\n}\n", "Базовый вариант."),
      sol("Через промежуточную переменную", "<?php\nfunction add(int $a, int $b): int {\n    $result = $a + $b;\n    return $result;\n}\n", "Явнее для отладки."),
      sol("Через сумму массива", "<?php\nfunction add(int $a, int $b): int {\n    return array_sum([$a, $b]);\n}\n", "Работает, но создаёт лишний массив."),
    ],
  },
  {
    id: 3, module: "M0", title: "Приветствие", difficulty: 1,
    statement: "Верните строку вида `Привет, ИМЯ!`. Если имя пустое — верните `Привет, !`.",
    signature: "function greet(string $name): string", template: fnTemplate("function greet(string $name): string"), entrypoint: "greet",
    tests: [
      t(["Аня"], "Привет, Аня!", true), t([""], "Привет, !", true), t(["Михаил"], "Привет, Михаил!"),
      t(["a"], "Привет, a!"), t(["Вася"], "Привет, Вася!"), t(["Ольга"], "Привет, Ольга!"),
    ],
    hints: ["Конкатенация строк в PHP — оператор `.`.", "`return 'Привет, ' . $name . '!';` — двойные кавычки тоже подойдут."],
    solutions: [
      sol("Конкатенация", "<?php\nfunction greet(string $name): string {\n    return 'Привет, ' . $name . '!';\n}\n", "Классический вариант."),
      sol("Интерполяция", "<?php\nfunction greet(string $name): string {\n    return \"Привет, $name!\";\n}\n", "Двойные кавычки раскрывают переменную."),
      sol("Через sprintf", "<?php\nfunction greet(string $name): string {\n    return sprintf('Привет, %s!', $name);\n}\n", "Удобно, если частей больше двух."),
    ],
  },
  {
    id: 4, module: "M0", title: "Площадь", difficulty: 1,
    statement: "Верните площадь прямоугольника `$w × $h`. Если хоть один параметр ≤ 0, верните `0`.",
    signature: "function area(int $w, int $h): int", template: fnTemplate("function area(int $w, int $h): int"), entrypoint: "area",
    tests: [
      t([3, 4], 12, true), t([0, 5], 0, true), t([-2, 4], 0), t([1, 1], 1), t([7, 3], 21), t([10, 10], 100),
    ],
    hints: ["Сначала проверьте граничные значения, потом умножайте.", "`if ($w <= 0 || $h <= 0) return 0;` — и дальше `$w * $h`."],
    solutions: [
      sol("С проверкой", "<?php\nfunction area(int $w, int $h): int {\n    if ($w <= 0 || $h <= 0) {\n        return 0;\n    }\n    return $w * $h;\n}\n", "Явная обработка крайних случаев."),
      sol("Через max", "<?php\nfunction area(int $w, int $h): int {\n    return max(0, $w) * max(0, $h);\n}\n", "Коротко, но читается хуже."),
      sol("Тернарный оператор", "<?php\nfunction area(int $w, int $h): int {\n    return $w <= 0 || $h <= 0 ? 0 : $w * $h;\n}\n", "Однострочник для простых условий."),
    ],
  },
  {
    id: 5, module: "M1", title: "Чётность", difficulty: 1,
    statement: "Верните `true`, если `$n` чётное, иначе `false`. Ноль и отрицательные чётные числа считаются чётными.",
    signature: "function isEven(int $n): bool", template: fnTemplate("function isEven(int $n): bool"), entrypoint: "isEven",
    tests: [
      t([2], true, true), t([0], true, true), t([3], false), t([-4], true), t([-1], false), t([1], false),
    ],
    hints: ["Остаток от деления на 2 равен нулю для чётных чисел.", "`return $n % 2 === 0;` — строгое сравнение обязательно."],
    solutions: [
      sol("Через остаток", "<?php\nfunction isEven(int $n): bool {\n    return $n % 2 === 0;\n}\n", "Эталон."),
      sol("Через побитовую маску", "<?php\nfunction isEven(int $n): bool {\n    return ($n & 1) === 0;\n}\n", "Работает и для отрицательных чисел."),
      sol("Через abs", "<?php\nfunction isEven(int $n): bool {\n    return abs($n) % 2 === 0;\n}\n", "Избыточно, но наглядно."),
    ],
  },
  {
    id: 6, module: "M1", title: "Деление и остаток", difficulty: 1,
    statement: "Верните массив `[целая_часть, остаток]` от деления `$a` на `$b`. Знаменатель всегда ненулевой. Остаток имеет знак делимого (как оператор `%` в PHP).",
    signature: "function divmod(int $a, int $b): array", template: fnTemplate("function divmod(int $a, int $b): array"), entrypoint: "divmod",
    tests: [
      t([10, 3], [3, 1], true), t([9, 3], [3, 0], true), t([-10, 3], [-3, -1]), t([0, 5], [0, 0]), t([7, 7], [1, 0]), t([1, 2], [0, 1]),
    ],
    hints: ["`intdiv($a, $b)` даёт целую часть, `%` — остаток.", "Верните `[$quotient, $remainder]` — массив из двух элементов."],
    solutions: [
      sol("intdiv + %", "<?php\nfunction divmod(int $a, int $b): array {\n    return [intdiv($a, $b), $a % $b];\n}\n", "Эталон."),
      sol("С переменными", "<?php\nfunction divmod(int $a, int $b): array {\n    $q = intdiv($a, $b);\n    $r = $a % $b;\n    return [$q, $r];\n}\n", "Явные имена для отладки."),
      sol("Без intdiv", "<?php\nfunction divmod(int $a, int $b): array {\n    $q = (int) ($a / $b);\n    return [$q, $a - $q * $b];\n}\n", "Тот же результат без встроенной функции."),
    ],
  },
  {
    id: 7, module: "M1", title: "Безопасное приведение", difficulty: 1,
    statement: "Верните целое число из строки `$s`. Допустимы ведущие/ведомые пробелы и знак. Если строка не является целым числом — верните `0`. `\"0012\"` → `12`.",
    signature: "function toIntSafe(string $s): int", template: fnTemplate("function toIntSafe(string $s): int"), entrypoint: "toIntSafe",
    tests: [
      t(["42"], 42, true), t(["abc"], 0, true), t([" -7 "], -7), t(["0"], 0), t(["3.14"], 0), t(["0012"], 12),
    ],
    hints: ["Обрежьте пробелы через `trim()` и проверьте регуляркой `^-?[0-9]+$`.", "Поддерживайте знак `+`: регулярка `/^[+-]?\\d+$/` после trim."],
    solutions: [
      sol("Regex + cast", "<?php\nfunction toIntSafe(string $s): int {\n    $s = trim($s);\n    return preg_match('/^[+-]?\\d+$/', $s) ? (int) $s : 0;\n}\n", "Предсказуемое поведение для ведущих нулей."),
      sol("Через filter_var", "<?php\nfunction toIntSafe(string $s): int {\n    $s = trim($s);\n    $s = preg_replace('/^0+(?=\\d)/', '', $s) ?? $s;\n    $value = filter_var($s, FILTER_VALIDATE_INT);\n    return $value === false ? 0 : $value;\n}\n", "filter_var отклоняет ведущие нули, поэтому их убираем заранее."),
      sol("Через ctype", "<?php\nfunction toIntSafe(string $s): int {\n    $s = trim($s);\n    $sign = str_starts_with($s, '-') ? -1 : 1;\n    $digits = ltrim($s, '+-');\n    return $digits !== '' && ctype_digit($digits) ? $sign * (int) $digits : 0;\n}\n", "Без регулярных выражений."),
    ],
  },
  {
    id: 8, module: "M1", title: "Строгое сравнение", difficulty: 1,
    statement: "Верните результат строгого сравнения `$a === $b`. Массивы сравниваются по значениям и порядку ключей.",
    signature: "function strictEquals(mixed $a, mixed $b): bool", template: fnTemplate("function strictEquals(mixed $a, mixed $b): bool"), entrypoint: "strictEquals",
    tests: [
      t([1, "1"], false, true), t([1, 1], true, true), t([null, false], false), t([[1, 2], [1, 2]], true), t([0, "0"], false), t([[], []], true),
    ],
    hints: ["`==` приводит типы, `===` — нет.", "Достаточно `return $a === $b;`."],
    solutions: [
      sol("=== ", "<?php\nfunction strictEquals(mixed $a, mixed $b): bool {\n    return $a === $b;\n}\n", "Эталон."),
      sol("Через get_debug_type", "<?php\nfunction strictEquals(mixed $a, mixed $b): bool {\n    return get_debug_type($a) === get_debug_type($b) && $a == $b;\n}\n", "Эмуляция строгого сравнения через типы."),
      sol("Через serialize", "<?php\nfunction strictEquals(mixed $a, mixed $b): bool {\n    return serialize($a) === serialize($b);\n}\n", "Работает для простых типов, но медленнее."),
    ],
  },
  {
    id: 9, module: "M1", title: "Значение по умолчанию", difficulty: 1,
    statement: "Верните имя `$n`, обрезанное по краям. Если `null` или пустая строка — верните `\"гость\"`.",
    signature: "function username(?string $n): string", template: fnTemplate("function username(?string $n): string"), entrypoint: "username",
    tests: [
      t(["Аня"], "Аня", true), t([null], "гость", true), t([""], "гость"), t(["  Bo  "], "Bo"), t([null], "гость"), t(["0"], "0"),
    ],
    hints: ["Null coalescing `??` подставляет значение по умолчанию.", "Сначала `trim((string) $n)`, потом проверка на пустоту."],
    solutions: [
      sol("Через ?:", "<?php\nfunction username(?string $n): string {\n    $name = trim($n ?? '');\n    return $name === '' ? 'гость' : $name;\n}\n", "Надёжно для null и пустой строки."),
      sol("Через.match", "<?php\nfunction username(?string $n): string {\n    return match (true) {\n        $n === null, trim($n) === '' => 'гость',\n        default => trim($n),\n    };\n}\n", "Демонстрация match."),
      sol("Через elvis", "<?php\nfunction username(?string $n): string {\n    $name = trim($n ?? '');\n    return $name !== '' ? $name : 'гость';\n}\n", "Явная проверка пустоты: '0' остаётся именем."),
    ],
  },
  {
    id: 10, module: "M2", title: "FizzBuzz", difficulty: 2,
    statement: "Верните массив строк от 1 до `$n`: число, `Fizz` для кратных 3, `Buzz` для кратных 5, `FizzBuzz` для кратных 15. При `$n <= 0` верните пустой массив.",
    signature: "function fizzbuzz(int $n): array", template: fnTemplate("function fizzbuzz(int $n): array"), entrypoint: "fizzbuzz",
    tests: [
      t([3], ["1", "2", "Fizz"], true),
      t([5], ["1", "2", "Fizz", "4", "Buzz"], true),
      t([0], [], false),
      t([15], ["1", "2", "Fizz", "4", "Buzz", "Fizz", "7", "8", "Fizz", "Buzz", "11", "Fizz", "13", "14", "FizzBuzz"]),
      t([1], ["1"]), t([-2], []),
    ],
    hints: ["Проверяйте делимость на 15 первой.", "`(string) $i` явно приводит к строке для элементов массива."],
    solutions: [
      sol("Цикл с условия", "<?php\nfunction fizzbuzz(int $n): array {\n    $out = [];\n    for ($i = 1; $i <= $n; $i++) {\n        $out[] = match (true) {\n            $i % 15 === 0 => 'FizzBuzz',\n            $i % 3 === 0 => 'Fizz',\n            $i % 5 === 0 => 'Buzz',\n            default => (string) $i,\n        };\n    }\n    return $out;\n}\n", "match читается лучше цепочки if."),
      sol("Через array_map", "<?php\nfunction fizzbuzz(int $n): array {\n    if ($n <= 0) return [];\n    return array_map(fn(int $i) => match (true) {\n        $i % 15 === 0 => 'FizzBuzz',\n        $i % 3 === 0 => 'Fizz',\n        $i % 5 === 0 => 'Buzz',\n        default => (string) $i,\n    }, range(1, $n));\n}\n", "Функциональный стиль."),
      sol("Через конкатенацию", "<?php\nfunction fizzbuzz(int $n): array {\n    $out = [];\n    for ($i = 1; $i <= $n; $i++) {\n        $word = '';\n        if ($i % 3 === 0) $word .= 'Fizz';\n        if ($i % 5 === 0) $word .= 'Buzz';\n        $out[] = $word === '' ? (string) $i : $word;\n    }\n    return $out;\n}\n", "Без match: слово наращивается постепенно."),
    ],
  },
  {
    id: 11, module: "M2", title: "Максимум из трёх", difficulty: 2,
    statement: "Верните наибольшее из `$a`, `$b`, `$c`. Все числа могут быть отрицательными или равными.",
    signature: "function max3(int $a, int $b, int $c): int", template: fnTemplate("function max3(int $a, int $b, int $c): int"), entrypoint: "max3",
    tests: [
      t([1, 5, 3], 5, true), t([-1, -2, -3], -1, true), t([7, 7, 7], 7), t([0, 0, -1], 0), t([-5, 0, 2], 2), t([10, 2, 9], 10),
    ],
    hints: ["Встроенная функция `max()` принимает любое число аргументов.", "Или через if: сравните `$a` с `$b`, затем результат с `$c`."],
    solutions: [
      sol("max()", "<?php\nfunction max3(int $a, int $b, int $c): int {\n    return max($a, $b, $c);\n}\n", "Эталон."),
      sol("Через if", "<?php\nfunction max3(int $a, int $b, int $c): int {\n    $m = $a;\n    if ($b > $m) $m = $b;\n    if ($c > $m) $m = $c;\n    return $m;\n}\n", "Явная логика без встроенных функций."),
      sol("Через сортировку", "<?php\nfunction max3(int $a, int $b, int $c): int {\n    $values = [$a, $b, $c];\n    rsort($values);\n    return $values[0];\n}\n", "Работает, но сортирует весь массив."),
    ],
  },
  {
    id: 12, module: "M2", title: "Сумма цифр", difficulty: 2,
    statement: "Верните сумму цифр абсолютного значения `$n`. Для отрицательных чисел знак игнорируется, `$n = 0` даёт `0`.",
    signature: "function digitSum(int $n): int", template: fnTemplate("function digitSum(int $n): int"), entrypoint: "digitSum",
    tests: [
      t([123], 6, true), t([0], 0, true), t([999], 27), t([-45], 9), t([1000], 1), t([7], 7),
    ],
    hints: ["`abs()` убирает знак, `% 10` даёт последнюю цифру.", "Повторяйте `$sum += $n % 10; $n = intdiv($n, 10);` пока `$n > 0`."],
    solutions: [
      sol("Цикл", "<?php\nfunction digitSum(int $n): int {\n    $n = abs($n);\n    $sum = 0;\n    while ($n > 0) {\n        $sum += $n % 10;\n        $n = intdiv($n, 10);\n    }\n    return $sum;\n}\n", "Классический алгоритм."),
      sol("Через строку", "<?php\nfunction digitSum(int $n): int {\n    return array_sum(str_split((string) abs($n)));\n}\n", "str_split даёт массив символов-цифр."),
      sol("Через array_reduce", "<?php\nfunction digitSum(int $n): int {\n    return array_reduce(str_split((string) abs($n)), fn(int $s, string $d) => $s + (int) $d, 0);\n}\n", "Функциональный вариант."),
    ],
  },
  {
    id: 13, module: "M2", title: "Число-палиндром", difficulty: 2,
    statement: "Верните `true`, если число читается одинаково в обе стороны. Отрицательные числа палиндромами не считаются, `0` — палиндром.",
    signature: "function isPalindromeNum(int $n): bool", template: fnTemplate("function isPalindromeNum(int $n): bool"), entrypoint: "isPalindromeNum",
    tests: [
      t([121], true, true), t([10], false, true), t([0], true), t([-121], false), t([12321], true), t([7], true),
    ],
    hints: ["Сравните строку numbers с её перевёрнутой копией через `strrev`.", "Сначала отбросьте отрицательные: `if ($n < 0) return false;`."],
    solutions: [
      sol("Через strrev", "<?php\nfunction isPalindromeNum(int $n): bool {\n    if ($n < 0) return false;\n    $s = (string) $n;\n    return $s === strrev($s);\n}\n", "Самый короткий вариант."),
      sol("Математический", "<?php\nfunction isPalindromeNum(int $n): bool {\n    if ($n < 0) return false;\n    $original = $n;\n    $rev = 0;\n    while ($n > 0) {\n        $rev = $rev * 10 + $n % 10;\n        $n = intdiv($n, 10);\n    }\n    return $original === $rev;\n}\n", "Без строковых преобразований."),
      sol("Через массив", "<?php\nfunction isPalindromeNum(int $n): bool {\n    if ($n < 0) return false;\n    $digits = str_split((string) $n);\n    return $digits === array_reverse($digits);\n}\n", "Наглядно, но медленнее."),
    ],
  },
  {
    id: 14, module: "M2", title: "Треугольник", difficulty: 2,
    statement: "По длинам сторон верните `равносторонний`, `равнобедренный`, `разносторонний` или `не треугольник`. Стороны должны быть положительными и удовлетворять неравенству треугольника.",
    signature: "function triangleType(int $a, int $b, int $c): string", template: fnTemplate("function triangleType(int $a, int $b, int $c): string"), entrypoint: "triangleType",
    tests: [
      t([3, 3, 3], "равносторонний", true), t([3, 4, 5], "разносторонний", true), t([2, 2, 3], "равнобедренный"),
      t([1, 1, 2], "не треугольник"), t([0, 2, 2], "не треугольник"), t([5, 3, 5], "равнобедренный"),
    ],
    hints: ["Сначала проверьте неравенство: сумма двух меньших строго больше большей.", "Отсортируйте стороны, затем сравните `s[0]+s[1] > s[2]`."],
    solutions: [
      sol("С сортировкой", "<?php\nfunction triangleType(int $a, int $b, int $c): string {\n    $s = [$a, $b, $c];\n    sort($s);\n    if ($s[0] <= 0 || $s[0] + $s[1] <= $s[2]) return 'не треугольник';\n    return match (true) {\n        $s[0] === $s[2] => 'равносторонний',\n        $s[0] === $s[1] || $s[1] === $s[2] => 'равнобедренный',\n        default => 'разносторонний',\n    };\n}\n", "Надёжная проверка неравенства."),
      sol("Без сортировки", "<?php\nfunction triangleType(int $a, int $b, int $c): string {\n    if ($a <= 0 || $b <= 0 || $c <= 0) return 'не треугольник';\n    if ($a + $b <= $c || $a + $c <= $b || $b + $c <= $a) return 'не треугольник';\n    if ($a === $b && $b === $c) return 'равносторонний';\n    if ($a === $b || $a === $c || $b === $c) return 'равнобедренный';\n    return 'разносторонний';\n}\n", "Явные условия для каждой пары."),
      sol("Через count(array_unique)", "<?php\nfunction triangleType(int $a, int $b, int $c): string {\n    $s = [$a, $b, $c];\n    if (min($s) <= 0 || array_sum($s) - 2 * max($s) <= 0) return 'не треугольник';\n    return match (count(array_unique($s))) {\n        1 => 'равносторонний',\n        2 => 'равнобедренный',\n        default => 'разносторонний',\n    };\n}\n", "Компактная классификация."),
    ],
  },
  {
    id: 15, module: "M3", title: "match: будни/выходные", difficulty: 2,
    statement: "Для строк `mon`–`fri` верните `будний`, для `sat`/`sun` — `выходной`, для любых других — `неизвестно`. Регистр важен, используйте `match`.",
    signature: "function dayKind(string $d): string", template: fnTemplate("function dayKind(string $d): string"), entrypoint: "dayKind",
    tests: [
      t(["sat"], "выходной", true), t(["mon"], "будний", true), t(["sun"], "выходной"), t(["fri"], "будний"),
      t([""], "неизвестно"), t(["monday"], "неизвестно"),
    ],
    hints: ["`match ($d) { 'sat', 'sun' => 'выходной', ... }`","Не забудьте `default` для неизвестных значений."],
    solutions: [
      sol("match", "<?php\nfunction dayKind(string $d): string {\n    return match ($d) {\n        'sat', 'sun' => 'выходной',\n        'mon', 'tue', 'wed', 'thu', 'fri' => 'будний',\n        default => 'неизвестно',\n    };\n}\n", "Эталон для PHP 8."),
      sol("match true", "<?php\nfunction dayKind(string $d): string {\n    return match (true) {\n        in_array($d, ['sat', 'sun'], true) => 'выходной',\n        in_array($d, ['mon', 'tue', 'wed', 'thu', 'fri'], true) => 'будний',\n        default => 'неизвестно',\n    };\n}\n", "Гибче, если появятся диапазоны."),
      sol("switch", "<?php\nfunction dayKind(string $d): string {\n    switch ($d) {\n        case 'sat': case 'sun': return 'выходной';\n        case 'mon': case 'tue': case 'wed': case 'thu': case 'fri': return 'будний';\n        default: return 'неизвестно';\n    }\n}\n", "Устаревший стиль, но работает."),
    ],
  },
  {
    id: 16, module: "M3", title: "Факториал", difficulty: 2,
    statement: "Верните факториал `$n` для `0..20`. Для отрицательных `$n` верните `0`. Значения выше 20 не передаются.",
    signature: "function fact(int $n): int", template: fnTemplate("function fact(int $n): int"), entrypoint: "fact",
    tests: [
      t([5], 120, true), t([0], 1, true), t([1], 1), t([10], 3628800), t([-3], 0), t([20], 2432902008176640000),
    ],
    hints: ["`0! = 1`, риекурсия: `n * fact(n-1)`.", "Или цикл от 2 до n с накапливанием произведения."],
    solutions: [
      sol("Рекурсия", "<?php\nfunction fact(int $n): int {\n    if ($n < 0) return 0;\n    return $n <= 1 ? 1 : $n * fact($n - 1);\n}\n", "Классика, глубина до 20 безопасна."),
      sol("Цикл", "<?php\nfunction fact(int $n): int {\n    if ($n < 0) return 0;\n    $r = 1;\n    for ($i = 2; $i <= $n; $i++) $r *= $i;\n    return $r;\n}\n", "Без расхода памяти на стек."),
      sol("array_product", "<?php\nfunction fact(int $n): int {\n    if ($n < 0) return 0;\n    return $n < 2 ? 1 : array_product(range(2, $n));\n}\n", "Коротко, но создаёт массив."),
    ],
  },
  {
    id: 17, module: "M3", title: "Фибоначчи", difficulty: 2,
    statement: "Верните число Фибоначчи `F(n)`: `F(0)=0`, `F(1)=1`, `F(n)=F(n-1)+F(n-2)`. Для отрицательных `n` верните `0`.",
    signature: "function fib(int $n): int", template: fnTemplate("function fib(int $n): int"), entrypoint: "fib",
    tests: [
      t([0], 0, true), t([10], 55, true), t([1], 1), t([2], 1), t([20], 6765), t([-1], 0),
    ],
    hints: ["Итеративный вариант: храните два последних значения.", "`$a = 0; $b = 1;` и на each шаге `[$a, $b] = [$b, $a + $b];`."],
    solutions: [
      sol("Итерация", "<?php\nfunction fib(int $n): int {\n    if ($n < 0) return 0;\n    $a = 0; $b = 1;\n    for ($i = 0; $i < $n; $i++) [$a, $b] = [$b, $a + $b];\n    return $a;\n}\n", "O(n) по времени и O(1) по памяти."),
      sol("Рекурсия", "<?php\nfunction fib(int $n): int {\n    if ($n < 0) return 0;\n    return $n < 2 ? $n : fib($n - 1) + fib($n - 2);\n}\n", "Просто, но экспоненциально медленно."),
      sol("Через массив", "<?php\nfunction fib(int $n): int {\n    if ($n < 0) return 0;\n    $f = [0, 1];\n    for ($i = 2; $i <= $n; $i++) $f[$i] = $f[$i - 1] + $f[$i - 2];\n    return $f[$n];\n}\n", "Наглядно, но O(n) памяти."),
    ],
  },
  {
    id: 18, module: "M3", title: "Скидка (named args)", difficulty: 2,
    statement: "Верните цену со скидкой: `p * (1 - disc/100)`, округлённую до двух знаков. Скидка вне диапазона `0..100` игнорируется. Параметр `disc` имеет значение по умолчанию `0.0`.",
    signature: "function price(float $p, float $disc = 0.0): float", template: fnTemplate("function price(float $p, float $disc = 0.0): float"), entrypoint: "price",
    tests: [
      t([100, 10], 90.0, true), t([100], 100.0, true), t([200, 25], 150.0), t([50, 0], 50.0), t([100, 110], 100.0), t([0, 50], 0.0),
    ],
    hints: ["Проверьте диапазон скидки перед расчётом.", "`round($value, 2)` избавит от ошибок представления float."],
    solutions: [
      sol("С проверкой", "<?php\nfunction price(float $p, float $disc = 0.0): float {\n    if ($disc < 0 || $disc > 100) $disc = 0.0;\n    return round($p * (1 - $disc / 100), 2);\n}\n", "Эталон."),
      sol("Через max/min", "<?php\nfunction price(float $p, float $disc = 0.0): float {\n    if ($disc < 0.0 || $disc > 100.0) return round($p, 2);\n    $disc = max(0.0, min(100.0, $disc));\n    return round($p * (1 - $disc / 100), 2);\n}\n", "Вне диапазона скидка игнорируется целиком."),
      sol("Через named args", "<?php\nfunction price(float $p, float $disc = 0.0): float {\n    $valid = $disc >= 0.0 && $disc <= 100.0;\n    return round($p - $p * ($valid ? $disc : 0.0) / 100, 2);\n}\n", "Эквивалентная формула."),
    ],
  },
  {
    id: 19, module: "M3", title: "Мультипликатор (fn)", difficulty: 2,
    statement: "Верните функцию-замыкание, умножающую аргумент на `$k`. Judge вызывает entrypoint с первым аргументом `$k`, затем эта функция получает второй аргумент набора теста. Пример: вход `[3, 4]` → `12`.",
    signature: "function multiplier(int $k): callable", template: fnTemplate("function multiplier(int $k): callable"), entrypoint: "multiplier",
    tests: [
      t([3, 4], 12, true), t([0, 5], 0, true), t([-2, 7], -14), t([1, 9], 9), t([10, 10], 100), t([5, 0], 0),
    ],
    hints: ["Стрелочная функция захватывает `$k` автоматически: `fn($x) => $x * $k`.", "Верните замыкание, не результат вызова."],
    solutions: [
      sol("fn", "<?php\nfunction multiplier(int $k): callable {\n    return fn(int $x) => $x * $k;\n}\n", "Идиоматичный PHP 7.4+."),
      sol("Анонимная функция", "<?php\nfunction multiplier(int $k): callable {\n    return function (int $x) use ($k): int {\n        return $x * $k;\n    };\n}\n", "Явный `use` для захвата."),
      sol("Через Closure::fromCallable", "<?php\nfunction multiplier(int $k): callable {\n    return Closure::fromCallable(static fn(int $x): int => $x * $k);\n}\n", "Избыточно, но корректно."),
    ],
  },
  {
    id: 20, module: "M4", title: "Сумма чётных", difficulty: 2,
    statement: "Дан массив целых чисел `$nums`. Верните сумму чётных элементов. Пустой массив → 0. Отрицательные чётные учитываются.",
    signature: "function sumEven(array $nums): int", template: "<?php\nfunction sumEven(array $nums): int {\n    $sum = 0;\n    // допишите решение\n    return $sum;\n}", entrypoint: "sumEven",
    tests: [
      t([[1, 2, 3, 4]], 6, true), t([[]], 0, true), t([[1, 3, 5]], 0), t([[-2, -3, 4]], 2), t([[10]], 10), t([[7, 8, 9, 10, 11]], 18),
    ],
    hints: [
      "Чётность — это `$n % 2 === 0`. Пройдитесь foreach и копите сумму.",
      "Либо `array_filter($nums, fn($n) => $n % 2 === 0)` и `array_sum()`. Пустой массив даст 0 сам.",
    ],
    solutions: [
      sol("Через foreach", "<?php\nfunction sumEven(array $nums): int {\n    $sum = 0;\n    foreach ($nums as $n) {\n        if ($n % 2 === 0) {\n            $sum += $n;\n        }\n    }\n    return $sum;\n}\n", "Явный цикл — понятнее новичку."),
      sol("Функционально", "<?php\nfunction sumEven(array $nums): int {\n    return array_sum(array_filter($nums, fn($n) => $n % 2 === 0));\n}\n", "Коротко, но создаёт промежуточный массив."),
      sol("Через pipe (8.5)", "<?php\nfunction sumEven(array $nums): int {\n    return $nums\n        |> (fn(array $values) => array_filter($values, fn($n) => $n % 2 === 0))\n        |> array_sum(...);\n}\n", "Современный стиль PHP 8.5: данные текут через конвейер."),
    ],
  },
];
