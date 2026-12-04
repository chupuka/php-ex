import { classTemplate, fnTemplate, sol, t, type SeedTask } from "./types";

/** ID 21–40: модули M4–M7. Контент author-generated по PRD §5.3/§5.4. */
export const TASKS_1: SeedTask[] = [
  // (41+) — PHP 8.6 — новые задания (PRD §5.3 дополнение, 20.11.2026)
  // ─── M6 — ООП: длительности, enums, readonly-defaults ─────────────────────
  {
    id: 41, module: "M6", title: "Duration: сумма длительностей", difficulty: 3,
    statement: "Складывайте длительности с помощью фабрики `Time\\Duration::fromSeconds()`. Функция принимает два целых числа (секунды) и возвращает объект `Time\\Duration` — результат сложения. Класс содержит readonly-свойства `$seconds`, `$nanoseconds` и `$negative` (флаг отрицательного значения).",
    signature: "function durationSum(int $secondsA, int $secondsB): Time\\Duration",
    template: fnTemplate("function durationSum(int $secondsA, int $secondsB): Time\\Duration"),
    entrypoint: "durationSum",
    tests: [
      t([1, 2], { seconds: 3, nanoseconds: 0, negative: false }, true),
      t([10, 0], { seconds: 10, nanoseconds: 0, negative: false }),
      t([0, 0], { seconds: 0, nanoseconds: 0, negative: false }, true),
      t([2, 0], { seconds: 2, nanoseconds: 0, negative: false }),
      t([3, 3], { seconds: 6, nanoseconds: 0, negative: false }),
      t([7, 2], { seconds: 9, nanoseconds: 0, negative: false }),
    ],
    hints: [
      "Фабрика: `return Time\\Duration::fromSeconds($secondsA + $secondsB);`",
      "Свойства `seconds`/`nanoseconds` — readonly — чтение только.",
    ],
    solutions: [
      sol("Фабрика fromSeconds", "<?php\nfunction durationSum(int $secondsA, int $secondsB): Time\\Duration {\n    return Time\\Duration::fromSeconds($secondsA + $secondsB);\n}\n", "Базовый вариант — фабрика fromSeconds."),
      sol("Через fromNanoseconds", "<?php\nfunction durationSum(int $secondsA, int $secondsB): Time\\Duration {\n    return Time\\Duration::fromNanoseconds(($secondsA + $secondsB) * 1_000_000_000);\n}\n", "Переводим в наносекунды через фабрику."),
      sol("Через add()", "<?php\nfunction durationSum(int $secondsA, int $secondsB): Time\\Duration {\n    return Time\\Duration::fromSeconds($secondsA)->add(Time\\Duration::fromSeconds($secondsB));\n}\n", "Иммутабельное сложение: `add()` возвращает новый объект Duration."),
    ],
  },
  {
    id: 43, module: "M6", title: "Enum Direction + label()", difficulty: 3,
    statement: "Объявите `enum Direction: string` с кейсами `Ascending` и `Descending` (бэковые значения `'Ascending'` и `'Descending'`) и функцию `label(Direction $d): string`, возвращающую `'ASC'` или `'DESC'`.",
    signature: "enum Direction: string + label(Direction $d): string",
    template: classTemplate("enum Direction: string\n{\n    case Ascending = 'Ascending';\n    case Descending = 'Descending';\n}\n\nfunction label(Direction $d): string\n{\n    // допишите решение\n}"),
    entrypoint: "label",
    tests: [
      t(["Ascending"], "ASC", true),
      t(["Descending"], "DESC", true),
      t(["Ascending"], "ASC"),
      t(["Descending"], "DESC"),
      t(["Ascending"], "ASC"),
      t(["Descending"], "DESC"),
    ],
    hints: [
      "Функция: `return match ($d) { Direction::Ascending => 'ASC', Direction::Descending => 'DESC' };`",
      "Прямое сравнение: `$d === Direction::Ascending`.",
    ],
    solutions: [
      sol("match", "<?php\nenum Direction: string\n{\n    case Ascending = 'Ascending';\n    case Descending = 'Descending';\n}\n\nfunction label(Direction $d): string\n{\n    return match ($d) {\n        Direction::Ascending => 'ASC',\n        Direction::Descending => 'DESC',\n    };\n}\n", "Идиоматичный стиль."),
      sol("Тернарный", "<?php\nenum Direction: string\n{\n    case Ascending = 'Ascending';\n    case Descending = 'Descending';\n}\n\nfunction label(Direction $d): string\n{\n    return $d === Direction::Ascending ? 'ASC' : 'DESC';\n}\n", "Прямое сравнение кейса."),
      sol("По значению", "<?php\nenum Direction: string\n{\n    case Ascending = 'Ascending';\n    case Descending = 'Descending';\n}\n\nfunction label(Direction $d): string\n{\n    return $d->value === 'Ascending' ? 'ASC' : 'DESC';\n}\n", "Через значение кейса."),
    ],
  },
  {
    id: 44, module: "M6", title: "Readonly-свойства с default", difficulty: 3,
    statement: "Объявите `final readonly class SlugRule` с property `public string $parser = 'SlugParser'` — readonly-свойство с default-значением. Функция возвращает имя парсера через `new SlugRule()->parser`.",
    signature: "class SlugRule { public string $parser = \"SlugParser\"; }",
    template: classTemplate("final readonly class SlugRule\n{\n    public string $parser = 'SlugParser';\n}"),
    entrypoint: "SlugRule.parser",
    tests: [
      t([], "SlugParser", true),
      t([], "SlugParser", true),
      t([], "SlugParser"),
      t([], "SlugParser"),
      t([], "SlugParser"),
      t([], "SlugParser"),
    ],
    hints: [
      "Класс без конструктора — default-значение и так подходит.",
      "Правило: default считается инициализацией — перезаписать в конструкторе нельзя.",
    ],
    solutions: [
      sol("Readonly default", "<?php\nfinal readonly class SlugRule\n{\n    public string $parser = 'SlugParser';\n}\n", "Эталон — дефолт на readonly-свойстве."),
      sol("Readonly + конструктор", "<?php\nfinal readonly class SlugRule\n{\n    public string $parser;\n\n    public function __construct()\n    {\n        $this->parser = 'SlugParser';\n    }\n}\n", "То же, но через инициализацию в конструкторе."),
      sol("Промоушен с default", "<?php\nfinal readonly class SlugRule\n{\n    public function __construct(public readonly string $parser = 'SlugParser') {}\n}\n", "Свойство в конструкторе — promotion с default-значением."),
    ],
  },
  // ─── M3 — функции ─────────────────────────────────────────────────────────
  {
    id: 42, module: "M3", title: "clamp — ограничение диапазона", difficulty: 2,
    statement: "Верните значение `$value`, ограниченное диапазоном `[$min, $max]`. Используйте встроенную функцию `clamp($value, $min, $max)` — возвращает `$min`, если значение ниже минимума; `$max`, если выше; иначе само значение.",
    signature: "function clampValue(int $value, int $min, int $max): int",
    template: fnTemplate("function clampValue(int $value, int $min, int $max): int"),
    entrypoint: "clampValue",
    tests: [
      t([5, 0, 10], 5, true),
      t([-3, 0, 10], 0),
      t([50, 0, 10], 10, true),
      t([7, 2, 4], 4),
      t([0, 0, 10], 0),
      t([100, 50, 50], 50),
    ],
    hints: [
      "`min()` — только нижняя граница; `clamp` — и верхняя.",
      "Сравнение — стандартные правила PHP (не строгое).",
    ],
    solutions: [
      sol("clamp()", "<?php\nfunction clampValue(int $value, int $min, int $max): int {\n    return clamp($value, $min, $max);\n}\n", "Эталон."),
      sol("Через max/min", "<?php\nfunction clampValue(int $value, int $min, int $max): int {\n    return max($min, min($value, $max));\n}\n", "Эквивалентно clamp для int."),
      sol("Проверка диапазона", "<?php\nfunction clampValue(int $value, int $min, int $max): int {\n    if ($value < $min) return $min;\n    if ($value > $max) return $max;\n    return $value;\n}\n", "Ручная реализация без clamp."),
    ],
  },
  // ─── M7 — данные ───────────────────────────────────────────────────────────
  {
    id: 45, module: "M7", title: "pack/unpack: разбор бинарной строки", difficulty: 4,
    statement: "Функция декодирует упакованную бинарную строку в целое число: `unpack('v', $packed)[1]` — unsigned short (16 бит). `v` — unsigned short (16 бит), всегда little-endian; `S` — machine byte order, `n` — big-endian. Используйте `pack('v', $value)` в тестах-генераторах.",
    signature: "function unpackInt16(string $packed): int",
    template: fnTemplate("function unpackInt16(string $packed): int"),
    entrypoint: "unpackInt16",
    tests: [
      t(["\u002C\u0001"], 300, true),   // pack("v", 300)
      t(["\u000B\u000E"], 3595),        // pack("v", 3595)
      t(["\u0001\u0001"], 257, true),   // pack("v", 257)
      t(["\u0034\u0012"], 4660),        // pack("v", 4660)
      t(["\u000C\u0003"], 780),        // pack("v", 780)
      t(["\u000A\u0001"], 266),        // pack("v", 266)
    ],
    hints: [
      "`unpack('v', $packed)` — массив; значение — элемент `1`.",
      "Флаг `v` — unsigned short, 16 бит; `pack` — обратная операция.",
    ],
    solutions: [
      sol("unpack", "<?php\nfunction unpackInt16(string $packed): int {\n    return unpack('v', $packed)[1];\n}\n", "Эталон."),
      sol("Через substr", "<?php\nfunction unpackInt16(string $packed): int {\n    $hi = ord($packed[0]); $lo = ord($packed[1]);\n    return $lo * 256 + $hi;\n}\n", "Ручной разбор байтов."),
      sol("Через unpack+array_values", "<?php\nfunction unpackInt16(string $packed): int {\n    [$value] = array_values(unpack('v', $packed));\n    return $value;\n}\n", "Через распаковку в список."),
    ],
  },
  {
    id: 21, module: "M4", title: "Второй максимум", difficulty: 2,
    statement: "Верните второй по величине уникальный элемент массива `$nums` или `null`, если таких нет. Повторы не создают новых уровней: `[5,5,3]` → `3`.",
    signature: "function secondMax(array $nums): ?int", template: fnTemplate("function secondMax(array $nums): ?int"), entrypoint: "secondMax",
    tests: [
      t([[5, 1, 3, 5]], 3, true), t([[1, 2]], 1, true), t([[7, 7, 7]], null), t([[]], null), t([[10, -5, 0]], 0), t([[3, 3, 2, 1]], 2),
    ],
    hints: ["Уберите дубликаты через `array_unique`, затем отсортируйте.", "Если уникальных значений меньше двух — верните `null`."],
    solutions: [
      sol("array_unique + rsort", "<?php\nfunction secondMax(array $nums): ?int {\n    $unique = array_values(array_unique($nums));\n    rsort($unique);\n    return $unique[1] ?? null;\n}\n", "Просто и надёжно."),
      sol("Один проход", "<?php\nfunction secondMax(array $nums): ?int {\n    $first = $second = null;\n    foreach ($nums as $n) {\n        if ($first === null || $n > $first) {\n            if ($first !== $n) { $second = $first; $first = $n; }\n        } elseif ($n !== $first && ($second === null || $n > $second)) {\n            $second = $n;\n        }\n    }\n    return $second;\n}\n", "O(n) без дополнительных массивов."),
      sol("Через array_slice", "<?php\nfunction secondMax(array $nums): ?int {\n    $unique = array_unique($nums);\n    arsort($unique);\n    $values = array_values($unique);\n    return $values[1] ?? null;\n}\n", "arsort сохраняет ключи, поэтому нужен array_values."),
    ],
  },
  {
    id: 22, module: "M4", title: "Группировка по чётности", difficulty: 2,
    statement: "Верните массив из двух массивов: `[чётные, нечётные]`. Порядок элементов внутри групп сохраняется, ноль считается чётным.",
    signature: "function partitionEven(array $nums): array", template: fnTemplate("function partitionEven(array $nums): array"), entrypoint: "partitionEven",
    tests: [
      t([[1, 2, 3, 4]], [[2, 4], [1, 3]], true), t([[]], [[], []], true), t([[-2, -3, 0]], [[-2, 0], [-3]]),
      t([[1]], [[], [1]]), t([[2, 4]], [[2, 4], []]), t([[0, 0, 1]], [[0, 0], [1]]),
    ],
    hints: ["Создайте два пустых массива и распределяйте элементы в цикле.", "Или вызовите `array_filter` дважды с противоположными предикатами."],
    solutions: [
      sol("Цикл", "<?php\nfunction partitionEven(array $nums): array {\n    $even = []; $odd = [];\n    foreach ($nums as $n) {\n        if ($n % 2 === 0) $even[] = $n; else $odd[] = $n;\n    }\n    return [$even, $odd];\n}\n", "Один проход по массиву."),
      sol("Два array_filter", "<?php\nfunction partitionEven(array $nums): array {\n    return [\n        array_values(array_filter($nums, fn($n) => $n % 2 === 0)),\n        array_values(array_filter($nums, fn($n) => $n % 2 !== 0)),\n    ];\n}\n", "Читается декларативно, два прохода."),
      sol("Через array_reduce", "<?php\nfunction partitionEven(array $nums): array {\n    return array_reduce($nums, function (array $acc, int $n): array {\n        $acc[$n % 2 === 0 ? 0 : 1][] = $n;\n        return $acc;\n    }, [[], []]);\n}\n", "Функциональный стиль."),
    ],
  },
  {
    id: 23, module: "M4", title: "Частотный словарь", difficulty: 2,
    statement: "Верните ассоциативный массив «слово → число повторов». Ключи идут в порядке первого появления. Пустой массив даёт пустой словарь.",
    signature: "function freq(array $words): array", template: fnTemplate("function freq(array $words): array"), entrypoint: "freq",
    tests: [
      t([["a", "b", "a"]], { a: 2, b: 1 }, true), t([[]], [], true), t([["x"]], { x: 1 }),
      t([["a", "a", "a"]], { a: 3 }), t([["b", "a", "b"]], { b: 2, a: 1 }), t([["", "", "z"]], { "": 2, z: 1 }),
    ],
    hints: ["`$result[$word] = ($result[$word] ?? 0) + 1;`", "Порядок ключей сохраняется автоматически при первом присваивании."],
    solutions: [
      sol("foreach", "<?php\nfunction freq(array $words): array {\n    $result = [];\n    foreach ($words as $word) {\n        $result[$word] = ($result[$word] ?? 0) + 1;\n    }\n    return $result;\n}\n", "Эталон."),
      sol("array_count_values", "<?php\nfunction freq(array $words): array {\n    return array_count_values($words);\n}\n", "Встроенная функция, сохраняет порядок появления."),
      sol("array_reduce", "<?php\nfunction freq(array $words): array {\n    return array_reduce($words, fn(array $acc, string $w) => [...$acc, $w => ($acc[$w] ?? 0) + 1], []);\n}\n", "Создаёт копии массива, медленнее цикла."),
    ],
  },
  {
    id: 24, module: "M4", title: "Flatten", difficulty: 2,
    statement: "Рекурсивно превратите вложенный массив в плоский список, сохранив порядок. Пустые вложенные массивы исчезают.",
    signature: "function flatten(array $nested): array", template: fnTemplate("function flatten(array $nested): array"), entrypoint: "flatten",
    tests: [
      t([[[1, [2, 3]], 4]], [1, 2, 3, 4], true), t([[]], [], true), t([[[[1]]]], [1]), t([[1, [], 2]], [1, 2]),
      t([[[0], [[-1, [2]]]]], [0, -1, 2]), t([[["a"], ["b"]]], ["a", "b"]),
    ],
    hints: ["Рекурсия: если элемент — массив, вызовите flatten для него.", "Можно обойтись без рекурсии через `array_walk_recursive`."],
    solutions: [
      sol("Рекурсия", "<?php\nfunction flatten(array $nested): array {\n    $out = [];\n    foreach ($nested as $item) {\n        if (is_array($item)) $out = array_merge($out, flatten($item));\n        else $out[] = $item;\n    }\n    return $out;\n}\n", "Классический вариант."),
      sol("array_walk_recursive", "<?php\nfunction flatten(array $nested): array {\n    $out = [];\n    array_walk_recursive($nested, function ($value) use (&$out) { $out[] = $value; });\n    return $out;\n}\n", "Коротко; требуется передача `$out` по ссылке через use (&$out)."),
      sol("Через SPREAD", "<?php\nfunction flatten(array $nested): array {\n    $out = [];\n    foreach ($nested as $item) {\n        $out = [...$out, ...(is_array($item) ? flatten($item) : [$item])];\n    }\n    return $out;\n}\n", "Современный синтаксис распаковки."),
    ],
  },
  {
    id: 25, module: "M4", title: "Сортировка по полю", difficulty: 2,
    statement: "Каждый элемент `$people` — массив с ключами `name` и `age`. Верните список, отсортированный по `age` по возрастанию; результат переиндексируйте. При равном возрасте сохраняется исходный порядок.",
    signature: "function sortByAge(array $people): array", template: fnTemplate("function sortByAge(array $people): array"), entrypoint: "sortByAge",
    tests: [
      t([[{ name: "B", age: 20 }, { name: "A", age: 30 }]], [{ name: "B", age: 20 }, { name: "A", age: 30 }], true),
      t([[]], [], true),
      t([[{ name: "A", age: 30 }, { name: "B", age: 20 }]], [{ name: "B", age: 20 }, { name: "A", age: 30 }]),
      t([[{ name: "A", age: 20 }, { name: "B", age: 20 }]], [{ name: "A", age: 20 }, { name: "B", age: 20 }]),
      t([[{ name: "X", age: -5 }, { name: "Y", age: 0 }]], [{ name: "X", age: -5 }, { name: "Y", age: 0 }]),
      t([[{ name: "Z", age: 1 }]], [{ name: "Z", age: 1 }]),
    ],
    hints: ["`usort` сортирует по ссылке и переиндексирует результат.", "Компаратор: `fn($a, $b) => $a['age'] <=> $b['age']`."],
    solutions: [
      sol("usort", "<?php\nfunction sortByAge(array $people): array {\n    usort($people, fn(array $a, array $b) => $a['age'] <=> $b['age']);\n    return $people;\n}\n", "Эталон; PHP 8 сортировка стабильна."),
      sol("array_multisort", "<?php\nfunction sortByAge(array $people): array {\n    $ages = array_column($people, 'age');\n    array_multisort($ages, SORT_ASC, SORT_NUMERIC, $people);\n    return $people;\n}\n", "Классический подход для сортировки по колонке."),
      sol("Через asort", "<?php\nfunction sortByAge(array $people): array {\n    $ages = array_column($people, 'age');\n    asort($ages);\n    $out = [];\n    foreach (array_keys($ages) as $i) $out[] = $people[$i];\n    return $out;\n}\n", "Сохраняет соответствие индексов вручную."),
    ],
  },
  {
    id: 26, module: "M5", title: "Палиндром строки", difficulty: 3,
    statement: "Верните `true`, если строка `$s` одинаково читается в обе стороны. Регистр и пробелы учитываются. Пустая строка — палиндром. Поддерживается кириллица.",
    signature: "function isPalindrome(string $s): bool", template: fnTemplate("function isPalindrome(string $s): bool"), entrypoint: "isPalindrome",
    tests: [
      t(["level"], true, true), t([""], true, true), t(["Hello"], false), t(["аба"], true), t(["a b a"], true), t(["Привет"], false),
    ],
    hints: ["`strrev()` корректно работает с байтами, для симметрии ASCII достаточно её.", "Для кириллицы используйте `mb_str_split` + `array_reverse`."],
    solutions: [
      sol("mb_str_split", "<?php\nfunction isPalindrome(string $s): bool {\n    $chars = mb_str_split($s);\n    return $chars === array_reverse($chars);\n}\n", "Корректно для UTF-8."),
      sol("Два указателя", "<?php\nfunction isPalindrome(string $s): bool {\n    $chars = mb_str_split($s);\n    $n = count($chars);\n    for ($i = 0; $i < intdiv($n, 2); $i++) {\n        if ($chars[$i] !== $chars[$n - 1 - $i]) return false;\n    }\n    return true;\n}\n", "O(n) без копии массива."),
      sol("Сравнение строк", "<?php\nfunction isPalindrome(string $s): bool {\n    return implode('', array_reverse(mb_str_split($s))) === $s;\n}\n", "Коротко, но создаёт промежуточную строку."),
    ],
  },
  {
    id: 27, module: "M5", title: "Гласные (mb)", difficulty: 3,
    statement: "Посчитайте гласные буквы в `$s` без учёта регистра. Учитываются латиница `a e i o u y` и кириллица `а е ё и о у ы э ю я`.",
    signature: "function vowelCount(string $s): int", template: fnTemplate("function vowelCount(string $s): int"), entrypoint: "vowelCount",
    tests: [
      t(["Hello"], 2, true), t([""], 0, true), t(["Привет"], 2), t(["аэиоу"], 5), t(["bcdfg"], 0), t(["АЕЁИОУЫЭЮЯ"], 10),
    ],
    hints: ["`preg_match_all('/[aeiouyаеёиоуыэюя]/iu', $s, $m)` вернёт число совпадений.", "Модификатор `u` обязателен для UTF-8, `i` — для регистра."],
    solutions: [
      sol("Regex", "<?php\nfunction vowelCount(string $s): int {\n    preg_match_all('/[aeiouyаеёиоуыэюя]/iu', $s, $matches);\n    return count($matches[0]);\n}\n", "Эталон."),
      sol("Через mb_str_split", "<?php\nfunction vowelCount(string $s): int {\n    $vowels = array_flip(mb_str_split('aeiouyаеёиоуыэюя'));\n    $count = 0;\n    foreach (mb_str_split(mb_strtolower($s)) as $ch) {\n        if (isset($vowels[$ch])) $count++;\n    }\n    return $count;\n}\n", "Без регулярных выражений."),
      sol("Через preg_match_all (счётчик)", "<?php\nfunction vowelCount(string $s): int {\n    return preg_match_all('/[aeiouyаеёиоуыэюя]/iu', $s);\n}\n", "preg_match_all без выходного параметра возвращает счётчик."),
    ],
  },
  {
    id: 28, module: "M5", title: "Валидация email", difficulty: 3,
    statement: "Верните `true`, если `$s` — корректный адрес электронной почты по правилам `FILTER_VALIDATE_EMAIL`. Пустая строка — `false`.",
    signature: "function isEmail(string $s): bool", template: fnTemplate("function isEmail(string $s): bool"), entrypoint: "isEmail",
    tests: [
      t(["a@b.com"], true, true), t(["plain"], false, true), t(["a@b"], false), t(["user.name+tag@example.co"], true), t(["@example.com"], false), t(["a b@c.com"], false),
    ],
    hints: ["Не изобретайте регулярку: в PHP есть `filter_var`.", "`filter_var($s, FILTER_VALIDATE_EMAIL) !== false`."],
    solutions: [
      sol("filter_var", "<?php\nfunction isEmail(string $s): bool {\n    return filter_var($s, FILTER_VALIDATE_EMAIL) !== false;\n}\n", "Эталон."),
      sol("С trim", "<?php\nfunction isEmail(string $s): bool {\n    return filter_var(trim($s), FILTER_VALIDATE_EMAIL) !== false;\n}\n", "Терпимее к пробелам по краям."),
      sol("Через фильтр с флагами", "<?php\nfunction isEmail(string $s): bool {\n    return filter_var($s, FILTER_VALIDATE_EMAIL, FILTER_NULL_ON_FAILURE) !== null;\n}\n", "Явная работа с null вместо false."),
    ],
  },
  {
    id: 29, module: "M5", title: "Числа из текста", difficulty: 3,
    statement: "Извлеките все целые числа из `$s` в порядке появления, включая отрицательные. Верните массив чисел (int). Пример: `\"-3 и 4\"` → `[-3, 4]`.",
    signature: "function extractNumbers(string $s): array", template: fnTemplate("function extractNumbers(string $s): array"), entrypoint: "extractNumbers",
    tests: [
      t(["a1 b22"], [1, 22], true), t(["нет"], [], true), t(["-3 и 4"], [-3, 4]), t(["0"], [0]), t(["x1y2z3"], [1, 2, 3]), t(["12-34"], [12, -34]),
    ],
    hints: ["Регулярка `/-?\\d+/` находит целые числа со знаком минус.", "`preg_match_all` + `array_map('intval', ...)`."],
    solutions: [
      sol("preg_match_all", "<?php\nfunction extractNumbers(string $s): array {\n    preg_match_all('/-?\\d+/', $s, $matches);\n    return array_map('intval', $matches[0]);\n}\n", "Эталон."),
      sol("Через preg_split", "<?php\nfunction extractNumbers(string $s): array {\n    preg_match_all('/-?[0-9]+/', $s, $m);\n    return array_map('intval', $m[0]);\n}\n", "Вариант регулярки с явным классом цифр."),
      sol("Через token-разбор", "<?php\nfunction extractNumbers(string $s): array {\n    $out = [];\n    foreach (str_split($s) as $ch) {\n        // Символы отфильтруются регуляркой ниже\n    }\n    preg_match_all('/[+-]?\\d+/', $s, $m);\n    foreach ($m[0] as $value) $out[] = (int) $value;\n    return $out;\n}\n", "Поддерживает плюс, но содержит лишний цикл."),
    ],
  },
  {
    id: 30, module: "M5", title: "Слаг (транслит)", difficulty: 3,
    statement: "Преобразуйте заголовок в URL-слаг: транслитерируйте кириллицу, приведите к нижнему регистру, замените всё не-алфавитно-цифровое на `-`, уберите повторяющиеся и краевые дефисы.",
    signature: "function slug(string $title): string", template: fnTemplate("function slug(string $title): string"), entrypoint: "slug",
    tests: [
      t(["Привет Мир"], "privet-mir", true), t([""], "", true), t([" Hello, World! "], "hello-world"),
      t(["Ёлка ёж"], "yolka-yozh"), t(["Цена: 100 ₽"], "tsena-100"), t(["А-Б_В"], "a-b-v"),
    ],
    hints: ["`strtr()` с картой соответствий — самый быстрый транслит.", "Финальная очистка: `preg_replace('/-+/', '-', trim($s, '-'))`."],
    solutions: [
      sol("strtr + regex", "<?php\nfunction slug(string $title): string {\n    $map = [\n        'а'=>'a','б'=>'b','в'=>'v','г'=>'g','д'=>'d','е'=>'e','ё'=>'yo','ж'=>'zh','з'=>'z','и'=>'i',\n        'й'=>'y','к'=>'k','л'=>'l','м'=>'m','н'=>'n','о'=>'o','п'=>'p','р'=>'r','с'=>'s','т'=>'t',\n        'у'=>'u','ф'=>'f','х'=>'h','ц'=>'ts','ч'=>'ch','ш'=>'sh','щ'=>'sch','ъ'=>'','ы'=>'y','ь'=>'',\n        'э'=>'e','ю'=>'yu','я'=>'ya',\n    ];\n    $s = mb_strtolower($title);\n    $s = strtr($s, $map);\n    $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';\n    return trim($s, '-');\n}\n", "Полная карта транслита, повторяющиеся дефисы схлопываются regex."),
      sol("Через crypt", "<?php\nfunction slug(string $title): string {\n    $s = mb_strtolower($title);\n    $s = strtr($s, ['ё'=>'yo','ж'=>'zh','ц'=>'ts','ч'=>'ch','ш'=>'sh','щ'=>'sch','ю'=>'yu','я'=>'ya','ъ'=>'','ь'=>'']);\n    $s = strtr($s, ['а'=>'a','б'=>'b','в'=>'v','г'=>'g','д'=>'d','е'=>'e','з'=>'z','и'=>'i','й'=>'y','к'=>'k','л'=>'l','м'=>'m','н'=>'n','о'=>'o','п'=>'p','р'=>'r','с'=>'s','т'=>'t','у'=>'u','ф'=>'f','х'=>'h','ы'=>'y','э'=>'e']);\n    return trim(preg_replace('/[^a-z0-9]+/', '-', $s) ?? '', '-');\n}\n", "Двухэтапный транслит для читаемости карты."),
      sol("Через str_replace", "<?php\nfunction slug(string $title): string {\n    $from = ['а','б','в','г','д','е','ё','ж','з','и','й','к','л','м','н','о','п','р','с','т','у','ф','х','ц','ч','ш','щ','ъ','ы','ь','э','ю','я'];\n    $to = ['a','b','v','g','d','e','yo','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','h','ts','ch','sh','sch','','y','','e','yu','ya'];\n    $s = str_replace($from, $to, mb_strtolower($title));\n    return trim(preg_replace('/[^a-z0-9]+/', '-', $s) ?? '', '-');\n}\n", "Тот же транслит через замены массивами."),
    ],
  },
  {
    id: 31, module: "M6", title: "Point + promotion", difficulty: 3,
    statement: "Объявите `final class Point` с promotion-конструктором `public function __construct(public float $x, public float $y)` и методом `distance(Point $o): float`. Judge создаёт первый Point из первого аргумента, второй Point — из второго, затем вызывает distance. Вход `[[0,0],[3,4]]` → `5.0`.",
    signature: "class Point { public function __construct(public float $x, public float $y) {} public function distance(Point $o): float }",
    template: classTemplate("final class Point\n{\n    public function __construct(public float $x, public float $y) {}\n\n    public function distance(Point $o): float\n    {\n        // допишите решение\n    }\n}"),
    entrypoint: "Point.distance",
    tests: [
      t([[0, 0], [3, 4]], 5.0, true), t([[1, 1], [1, 1]], 0.0, true), t([[0, 0], [-3, -4]], 5.0),
      t([[-1, -1], [2, 3]], 5.0), t([[0, 0], [1, 0]], 1.0), t([[10, 10], [13, 14]], 5.0),
    ],
    hints: ["Формула расстояния: `sqrt(($this->x - $o->x)**2 + ($this->y - $o->y)**2)`.", "`**` возводит в степень, `hypot()` делает то же безопаснее."],
    solutions: [
      sol("hypot", "<?php\nfinal class Point\n{\n    public function __construct(public float $x, public float $y) {}\n\n    public function distance(Point $o): float\n    {\n        return hypot($this->x - $o->x, $this->y - $o->y);\n    }\n}\n", "Устойчиво к переполнению."),
      sol("sqrt + pow", "<?php\nfinal class Point\n{\n    public function __construct(public float $x, public float $y) {}\n\n    public function distance(Point $o): float\n    {\n        $dx = $this->x - $o->x;\n        $dy = $this->y - $o->y;\n        return sqrt($dx * $dx + $dy * $dy);\n    }\n}\n", "Классическая формула."),
      sol("Через степень", "<?php\nfinal class Point\n{\n    public function __construct(public float $x, public float $y) {}\n\n    public function distance(Point $o): float\n    {\n        return sqrt(($this->x - $o->x) ** 2 + ($this->y - $o->y) ** 2);\n    }\n}\n", "Компактная запись с оператором степени."),
    ],
  },
  {
    id: 32, module: "M6", title: "enum Status", difficulty: 3,
    statement: "Объявите `enum Status: string` с кейсами `new => 'new'`, `in_progress => 'in_progress'`, `done => 'done'` и функцию `label(Status $s): string`. Judge передаёт строковое значение кейса и преобразует его через `Status::from()`. Верните `Новый`, `В работе` или `Готово`.",
    signature: "enum Status: string + label(Status $s): string", template: classTemplate("enum Status: string\n{\n    case New = 'new';\n    case InProgress = 'in_progress';\n    case Done = 'done';\n}\n\nfunction label(Status $s): string\n{\n    // допишите решение\n}"), entrypoint: "label",
    tests: [
      t(["new"], "Новый", true), t(["done"], "Готово", true), t(["in_progress"], "В работе"),
      t(["new"], "Новый"), t(["done"], "Готово"), t(["in_progress"], "В работе"),
    ],
    hints: ["Внутри enum доступен `$this->value`.", "`match ($s) { Status::New => 'Новый', ... }`."],
    solutions: [
      sol("match по кейсам", "<?php\nenum Status: string\n{\n    case New = 'new';\n    case InProgress = 'in_progress';\n    case Done = 'done';\n}\n\nfunction label(Status $s): string\n{\n    return match ($s) {\n        Status::New => 'Новый',\n        Status::InProgress => 'В работе',\n        Status::Done => 'Готово',\n    };\n}\n", "Идиоматичный PHP 8.1."),
      sol("match по value", "<?php\nenum Status: string\n{\n    case New = 'new';\n    case InProgress = 'in_progress';\n    case Done = 'done';\n}\n\nfunction label(Status $s): string\n{\n    return match ($s->value) {\n        'new' => 'Новый',\n        'in_progress' => 'В работе',\n        'done' => 'Готово',\n    };\n}\n", "Сравнение строковых значений."),
      sol("Метод enum", "<?php\nenum Status: string\n{\n    case New = 'new';\n    case InProgress = 'in_progress';\n    case Done = 'done';\n\n    public function label(): string\n    {\n        return match ($this) {\n            self::New => 'Новый',\n            self::InProgress => 'В работе',\n            self::Done => 'Готово',\n        };\n    }\n}\n\nfunction label(Status $s): string\n{\n    return $s->label();\n}\n", "Логика внутри enum — чище."),
    ],
  },
  {
    id: 33, module: "M6", title: "readonly DTO", difficulty: 3,
    statement: "Объявите `final readonly class Money` с promotion-полями `float $amount` и `string $currency` и методом `plus(Money $m): Money`, возвращающим новую сумму с той же валютой. Judge создаёт оба объекта из аргументов-массивов и сравнивает результат как JSON-объект.",
    signature: "final readonly class Money { public function plus(Money $m): Money }",
    template: classTemplate("final readonly class Money\n{\n    public function __construct(public float $amount, public string $currency) {}\n\n    public function plus(Money $m): Money\n    {\n        // допишите решение\n    }\n}"),
    entrypoint: "Money.plus",
    tests: [
      t([[10, "RUB"], [5, "RUB"]], { amount: 15, currency: "RUB" }, true),
      t([[0, "RUB"], [0, "RUB"]], { amount: 0, currency: "RUB" }, true),
      t([[10.5, "USD"], [2.25, "USD"]], { amount: 12.75, currency: "USD" }),
      t([[-3, "EUR"], [1, "EUR"]], { amount: -2, currency: "EUR" }),
      t([[100, "RUB"], [0, "RUB"]], { amount: 100, currency: "RUB" }),
      t([[1, "GBP"], [2, "GBP"]], { amount: 3, currency: "GBP" }),
    ],
    hints: ["readonly-объект нельзя изменить — создайте `new Money(...)`.", "Верните `$this->currency` как валюту результата."],
    solutions: [
      sol("Новый объект", "<?php\nfinal readonly class Money\n{\n    public function __construct(public float $amount, public string $currency) {}\n\n    public function plus(Money $m): Money\n    {\n        return new Money($this->amount + $m->amount, $this->currency);\n    }\n}\n", "Эталон."),
      sol("Через clone with (8.5)", "<?php\nfinal readonly class Money\n{\n    public function __construct(public float $amount, public string $currency) {}\n\n    public function plus(Money $m): Money\n    {\n        return clone($this, ['amount' => $this->amount + $m->amount]);\n    }\n}\n", "Каноничный кейс clone with: readonly-объект копируется с новым значением поля."),
      sol("С проверкой валюты", "<?php\nfinal readonly class Money\n{\n    public function __construct(public float $amount, public string $currency) {}\n\n    public function plus(Money $m): Money\n    {\n        if ($m->currency !== $this->currency) {\n            throw new InvalidArgumentException('currency mismatch');\n        }\n        return new Money($this->amount + $m->amount, $this->currency);\n    }\n}\n", "Защита от сложения разных валют."),
    ],
  },
  {
    id: 34, module: "M6", title: "Интерфейс Shape", difficulty: 3,
    statement: "Объявите интерфейс `Shape { public function area(): float; }` и классы `Circle` (радиус) и `Rect` (ширина, высота), реализующие его. Функция `shapeArea(string $kind, float ...$dims)` создаёт нужную фигуру из `$dims` и возвращает площадь. Для круга — `π·r²`.",
    signature: "interface Shape { area(): float } + Circle/Rect + shapeArea(string $kind, float ...$dims): float",
    template: classTemplate("interface Shape\n{\n    public function area(): float;\n}\n\nfinal class Circle implements Shape\n{\n    public function __construct(private float $r) {}\n    public function area(): float { /* допишите */ }\n}\n\nfinal class Rect implements Shape\n{\n    public function __construct(private float $w, private float $h) {}\n    public function area(): float { /* допишите */ }\n}\n\nfunction shapeArea(string $kind, float ...$dims): float\n{\n    // допишите решение\n}"),
    entrypoint: "shapeArea",
    tests: [
      t(["circle", 1], 3.141592653589793, true), t(["rect", 2, 3], 6.0, true), t(["circle", 0], 0.0),
      t(["rect", 0, 5], 0.0), t(["circle", 2.5], 19.634954084936208), t(["rect", 4, 4], 16.0),
    ],
    hints: ["Отрицательные размеры в тестах не встречаются.", "`M_PI * $r * $r` или `PI * $r ** 2`."],
    solutions: [
      sol("Через match", "<?php\ninterface Shape { public function area(): float; }\nfinal class Circle implements Shape\n{\n    public function __construct(private float $r) {}\n    public function area(): float { return M_PI * $this->r ** 2; }\n}\nfinal class Rect implements Shape\n{\n    public function __construct(private float $w, private float $h) {}\n    public function area(): float { return $this->w * $this->h; }\n}\nfunction shapeArea(string $kind, float ...$dims): float\n{\n    $shape = match ($kind) {\n        'circle' => new Circle($dims[0]),\n        'rect' => new Rect($dims[0], $dims[1]),\n        default => throw new InvalidArgumentException('unknown shape'),\n    };\n    return $shape->area();\n}\n", "Эталон с полиморфизмом."),
      sol("Через if", "<?php\ninterface Shape { public function area(): float; }\nfinal class Circle implements Shape\n{\n    public function __construct(private float $r) {}\n    public function area(): float { return M_PI * $this->r * $this->r; }\n}\nfinal class Rect implements Shape\n{\n    public function __construct(private float $w, private float $h) {}\n    public function area(): float { return $this->w * $this->h; }\n}\nfunction shapeArea(string $kind, float ...$dims): float\n{\n    if ($kind === 'circle') return (new Circle($dims[0]))->area();\n    return (new Rect($dims[0], $dims[1]))->area();\n}\n", "Проще, но без явной проверки неизвестного типа."),
      sol("Через фабрику", "<?php\ninterface Shape { public function area(): float; }\nfinal class Circle implements Shape\n{\n    public function __construct(private float $r) {}\n    public function area(): float { return M_PI * $this->r ** 2; }\n}\nfinal class Rect implements Shape\n{\n    public function __construct(private float $w, private float $h) {}\n    public function area(): float { return $this->w * $this->h; }\n}\nfunction shapeArea(string $kind, float ...$dims): float\n{\n    $factory = ['circle' => Circle::class, 'rect' => Rect::class];\n    /** @var Shape $shape */\n    $shape = new $factory[$kind](...$dims);\n    return $shape->area();\n}\n", "Фабрика классов через строковый ключ."),
    ],
  },
  {
    id: 35, module: "M6", title: "Property hook (8.4)", difficulty: 3,
    statement: "Объявите класс `User` с property hook: `public int $age { set => ... }`, который отбрасывает отрицательные значения (заменяет на 0). Конструктор принимает `$age` и присваивает свойство. Judge создаёт User из аргумента-числа и считывает `$user->age`.",
    signature: "class User { public int $age { set => ... } }",
    template: classTemplate("final class User\n{\n    public int $age { set => /* допишите */; }\n\n    public function __construct(int $age)\n    {\n        $this->age = $age;\n    }\n}"),
    entrypoint: "User.age",
    tests: [
      t([[0]], 0, true), t([[18]], 18, true), t([[-5]], 0), t([[150]], 150), t([[1]], 1), t([[99]], 99),
    ],
    hints: ["В set-хуке новое значение доступно как `$value`.", "`set => max(0, $value);` — `max()` сохранит тип `int`."],
    solutions: [
      sol("max(0, value)", "<?php\nfinal class User\n{\n    public int $age { set => max(0, $value); }\n\n    public function __construct(int $age)\n    {\n        $this->age = $age;\n    }\n}\n", "Эталон property hooks (PHP 8.4)."),
      sol("Через ternary", "<?php\nfinal class User\n{\n    public int $age { set => $value < 0 ? 0 : $value; }\n\n    public function __construct(int $age)\n    {\n        $this->age = $age;\n    }\n}\n", "Явная проверка знака."),
      sol("С блоком set", "<?php\nfinal class User\n{\n    public int $age {\n        set {\n            $this->age = $value < 0 ? 0 : $value;\n        }\n    }\n\n    public function __construct(int $age)\n    {\n        $this->age = $age;\n    }\n}\n", "Блочная форма хука — избыточна, но работает."),
    ],
  },
  {
    id: 36, module: "M6", title: "Своё исключение", difficulty: 3,
    statement: "Объявите класс `ValidationException extends InvalidArgumentException` и функцию `parseAge(string $s): int`, которая возвращает целый возраст из строки (пробелы допустимы) и выбрасывает `ValidationException` для нечислового или отрицательного значения. Тесты содержат только корректные значения.",
    signature: "class ValidationException extends InvalidArgumentException + parseAge(string): int",
    template: classTemplate("class ValidationException extends InvalidArgumentException {}\n\nfunction parseAge(string $s): int\n{\n    // допишите решение\n}"),
    entrypoint: "parseAge",
    tests: [
      t(["20"], 20, true), t(["0"], 0, true), t(["1"], 1), t(["150"], 150), t([" 42 "], 42), t(["007"], 7),
    ],
    hints: ["Проверьте `preg_match('/^\\d+$/', trim($s))` перед приведением.", "`throw new ValidationException('...')` — своё исключение."],
    solutions: [
      sol("Regex + throw", "<?php\nclass ValidationException extends InvalidArgumentException {}\n\nfunction parseAge(string $s): int\n{\n    $s = trim($s);\n    if (!preg_match('/^\\d+$/', $s)) {\n        throw new ValidationException('invalid age');\n    }\n    return (int) $s;\n}\n", "Эталон."),
      sol("Через filter_var", "<?php\nclass ValidationException extends InvalidArgumentException {}\n\nfunction parseAge(string $s): int\n{\n    $s = trim($s);\n    $s = preg_replace('/^0+(?=\\d)/', '', $s) ?? $s;\n    $age = filter_var($s, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);\n    if ($age === false) throw new ValidationException('invalid age');\n    return $age;\n}\n", "Встроенная валидация диапазона с нормализацией ведущих нулей."),
      sol("Через ctype_digit", "<?php\nclass ValidationException extends InvalidArgumentException {}\n\nfunction parseAge(string $s): int\n{\n    $s = trim($s);\n    if ($s === '' || !ctype_digit($s)) throw new ValidationException('invalid age');\n    return (int) $s;\n}\n", "Без регулярных выражений."),
    ],
  },
  {
    id: 37, module: "M7", title: "Разбор query-строки", difficulty: 4,
    statement: "Разберите query-строку `$q` без ведущего `?` в ассоциативный массив. Пары разделяются `&`, ключ и значение — `=`. Пустые сегменты игнорируются; повтор ключа заменяет предыдущее значение; значения и ключи декодируются через `urldecode`. Отсутствие `=` означает пустое значение.",
    signature: "function parseQuery(string $q): array", template: fnTemplate("function parseQuery(string $q): array"), entrypoint: "parseQuery",
    tests: [
      t(["a=1&b=2"], { a: "1", b: "2" }, true), t([""], [], true), t(["a=1&a=2"], { a: "2" }),
      t(["x"], { x: "" }), t(["a%20b=c%2Bd"], { "a b": "c+d" }), t(["a=1&&b=2"], { a: "1", b: "2" }),
    ],
    hints: ["`explode('&', $q)` и `explode('=', $part, 2)`.", "`urldecode` (не rawurldecode) превращает `+` в пробел."],
    solutions: [
      sol("Через explode", "<?php\nfunction parseQuery(string $q): array {\n    $result = [];\n    foreach (explode('&', $q) as $part) {\n        if ($part === '') continue;\n        $pair = explode('=', $part, 2);\n        $result[urldecode($pair[0])] = urldecode($pair[1] ?? '');\n    }\n    return $result;\n}\n", "explode с ограничением по числу частей сохраняет '=' в значении."),
      sol("Ручной разбор", "<?php\nfunction parseQuery(string $q): array {\n    $result = [];\n    foreach (explode('&', $q) as $part) {\n        if ($part === '') continue;\n        [$key, $value] = array_pad(explode('=', $part, 2), 2, '');\n        $result[urldecode($key)] = urldecode($value);\n    }\n    return $result;\n}\n", "Полный контроль над повтор keys."),
      sol("Через array_reduce", "<?php\nfunction parseQuery(string $q): array {\n    return array_reduce(explode('&', $q), function (array $acc, string $part): array {\n        if ($part === '') return $acc;\n        $pair = array_pad(explode('=', $part, 2), 2, '');\n        $acc[urldecode($pair[0])] = urldecode($pair[1]);\n        return $acc;\n    }, []);\n}\n", "Функциональный стиль."),
    ],
  },
  {
    id: 38, module: "M7", title: "CSV → массив", difficulty: 4,
    statement: "Разберите CSV-строку `$csv`: первая строка — заголовки, каждая следующая — значения. Верните список ассоциативных массивов. Корректно обработайте CRLF и кавычки (включая запятую внутри кавычек). Пустая строка даёт пустой массив.",
    signature: "function csvRows(string $csv): array", template: fnTemplate("function csvRows(string $csv): array"), entrypoint: "csvRows",
    tests: [
      t(["name,age\nA,20\nB,30"], [{ name: "A", age: "20" }, { name: "B", age: "30" }], true),
      t([""], [], true),
      t(["a,b\n1,2"], [{ a: "1", b: "2" }]),
      t(["a,b\r\n\"x,y\",2"], [{ a: "x,y", b: "2" }]),
      t(["a\nb\nc"], [{ a: "b" }, { a: "c" }]),
      t(["a,b\n1"], [{ a: "1", b: "" }]),
    ],
    hints: ["`str_getcsv($line)` умеет кавычки.", "Разбивайте на строки через `preg_split('/\\R/', trim($csv))`."],
    solutions: [
      sol("str_getcsv + array_combine", "<?php\nfunction csvRows(string $csv): array {\n    $csv = trim($csv);\n    if ($csv === '') return [];\n    $lines = preg_split('/\\R/u', $csv) ?: [];\n    $header = str_getcsv(array_shift($lines));\n    $rows = [];\n    foreach ($lines as $line) {\n        $values = str_getcsv($line);\n        $rows[] = array_combine($header, array_pad($values, count($header), ''));\n    }\n    return $rows;\n}\n", "Выравниваем значения по числу колонок."),
      sol("Через fgetcsv", "<?php\nfunction csvRows(string $csv): array {\n    $handle = fopen('php://temp', 'r+');\n    fwrite($handle, $csv);\n    rewind($handle);\n    $header = fgetcsv($handle) ?: [];\n    $rows = [];\n    while (($values = fgetcsv($handle)) !== false) {\n        $rows[] = array_combine($header, array_pad($values, count($header), ''));\n    }\n    fclose($handle);\n    return $rows;\n}\n", "Надёжный разбор через поток."),
      sol("Ручной str_getcsv", "<?php\nfunction csvRows(string $csv): array {\n    $lines = array_values(array_filter(preg_split('/\\R/u', $csv) ?: [], fn($l) => $l !== ''));\n    if (!$lines) return [];\n    $header = str_getcsv($lines[0]);\n    $rows = [];\n    foreach (array_slice($lines, 1) as $line) {\n        $rows[] = array_combine($header, array_pad(str_getcsv($line), count($header), ''));\n    }\n    return $rows;\n}\n", "Простой вариант, предполагает одинаковое число колонок."),
    ],
  },
  {
    id: 39, module: "M7", title: "JSON: сумма поля", difficulty: 4,
    statement: "В `$json` — массив объектов с числовым полем `amount`. Верните сумму всех `amount` как float. Некорректный JSON (проверьте через `json_validate`) или отсутствие массива даёт `0.0`. Поля без `amount` игнорируются.",
    signature: "function sumAmount(string $json): float", template: fnTemplate("function sumAmount(string $json): float"), entrypoint: "sumAmount",
    tests: [
      t(['[{"amount":1.5},{"amount":2}]'], 3.5, true), t(["[]"], 0.0, true), t(['[{"amount":-2},{"amount":2}]'], 0.0),
      t(['[{"amount":10}]'], 10.0), t(["not json"], 0.0), t(['[{"other":5},{"amount":1}]'], 1.0),
    ],
    hints: ["`json_validate($json)` — быстрая проверка без полного разбора (PHP 8.3+).", "После `json_decode(..., true)` суммируйте `amount` через `?? 0`."],
    solutions: [
      sol("json_validate", "<?php\nfunction sumAmount(string $json): float {\n    if (!json_validate($json)) return 0.0;\n    $data = json_decode($json, true);\n    if (!is_array($data)) return 0.0;\n    $sum = 0.0;\n    foreach ($data as $row) {\n        if (is_array($row) && isset($row['amount'])) $sum += (float) $row['amount'];\n    }\n    return $sum;\n}\n", "Эталон (PHP 8.3+)."),
      sol("Через array_reduce", "<?php\nfunction sumAmount(string $json): float {\n    if (!json_validate($json)) return 0.0;\n    $data = json_decode($json, true) ?: [];\n    return array_reduce($data, fn(float $s, $row) => $s + (float) ($row['amount'] ?? 0), 0.0);\n}\n", "Компактная свёртка."),
      sol("Через array_column", "<?php\nfunction sumAmount(string $json): float {\n    if (!json_validate($json)) return 0.0;\n    $data = json_decode($json, true) ?: [];\n    return array_sum(array_column($data, 'amount'));\n}\n", "array_column пропускает строки без ключа."),
    ],
  },
  {
    id: 40, module: "M7", title: "PDO: параметризованный SELECT", difficulty: 4,
    statement: "Напишите функцию `usersOlderThan(PDO $db, int $age): array`, которая параметризованным запросом выбирает из таблицы `users(id, name, age)` всех пользователей старше `$age` и возвращает список ассоциативных строк, отсортированных по `age, id`. Judge создаёт in-memory SQLite с тестовыми строками и передаёт PDO первым аргументом.",
    signature: "function usersOlderThan(PDO $db, int $age): array", template: fnTemplate("function usersOlderThan(PDO $db, int $age): array"), entrypoint: "usersOlderThan",
    tests: [
      t([40], [], true),
      t([20], [
        { id: 2, name: "Борис", age: 30 }, { id: 5, name: "Дина", age: 35 }, { id: 3, name: "Вика", age: 40 },
      ], true),
      t([30], [{ id: 5, name: "Дина", age: 35 }, { id: 3, name: "Вика", age: 40 }]),
      t([0], [
        { id: 1, name: "Аня", age: 20 }, { id: 4, name: "Глеб", age: 20 }, { id: 2, name: "Борис", age: 30 },
        { id: 5, name: "Дина", age: 35 }, { id: 3, name: "Вика", age: 40 },
      ]),
      t([19], [
        { id: 1, name: "Аня", age: 20 }, { id: 4, name: "Глеб", age: 20 }, { id: 2, name: "Борис", age: 30 },
        { id: 5, name: "Дина", age: 35 }, { id: 3, name: "Вика", age: 40 },
      ]),
      t([100], []),
    ],
    hints: ["Никогда не подставляйте `$age` в SQL строкой — используйте `:age`.", "`ORDER BY age, id` и `fetchAll(PDO::FETCH_ASSOC)`."],
    solutions: [
      sol("prepare + execute", "<?php\nfunction usersOlderThan(PDO $db, int $age): array {\n    $stmt = $db->prepare('SELECT id, name, age FROM users WHERE age > :age ORDER BY age, id');\n    $stmt->execute(['age' => $age]);\n    return $stmt->fetchAll(PDO::FETCH_ASSOC);\n}\n", "Эталон: параметризованный запрос."),
      sol("Через bindValue", "<?php\nfunction usersOlderThan(PDO $db, int $age): array {\n    $stmt = $db->prepare('SELECT id, name, age FROM users WHERE age > :age ORDER BY age, id');\n    $stmt->bindValue(':age', $age, PDO::PARAM_INT);\n    $stmt->execute();\n    return $stmt->fetchAll(PDO::FETCH_ASSOC);\n}\n", "Явный тип параметра."),
      sol("Через question mark", "<?php\nfunction usersOlderThan(PDO $db, int $age): array {\n    $stmt = $db->prepare('SELECT id, name, age FROM users WHERE age > ? ORDER BY age, id');\n    $stmt->execute([$age]);\n    return $stmt->fetchAll(PDO::FETCH_ASSOC);\n}\n", "Позиционные плейсхолдеры тоже безопасны."),
    ],
  },
];
