/**
 * Задачи 86–100: M6 (ООП) + M7 (Данные) — завершение расширения до 100 задач.
 */
import { classTemplate, fnTemplate, sol, t, type SeedTask } from "./types";

interface FnTask {
  id: number;
  module: string;
  title: string;
  difficulty: number;
  statement: string;
  signature: string;
  template: string;
  entrypoint: string;
  tests: Array<[unknown[], unknown, boolean?]>;
  hints: [string, string];
  solutions: Array<[string, string, string]>;
}

const fn = (spec: Omit<FnTask, "template" | "entrypoint">): SeedTask => ({
  ...spec,
  template: fnTemplate(spec.signature),
  entrypoint: spec.signature.match(/function\s+(\w+)\s*\(/)?.[1] ?? "",
  tests: spec.tests.map(([input, expected, open]) => t(input, expected, open === true)),
  hints: spec.hints,
  solutions: spec.solutions.map(([title, body, note]) =>
    sol(title, `<?php\n${spec.signature} {\n${body}\n}\n`, note),
  ),
});

/** Классовая задача: код эталона — полный PHP-файл, шаблон — classTemplate. */
const cls = (spec: Omit<FnTask, "template" | "entrypoint"> & { entrypoint: string; templateCode: string }): SeedTask => ({
  id: spec.id, module: spec.module, title: spec.title, difficulty: spec.difficulty,
  statement: spec.statement, signature: spec.signature,
  template: classTemplate(spec.templateCode), entrypoint: spec.entrypoint,
  tests: spec.tests.map(([input, expected, open]) => t(input, expected, open === true)),
  hints: spec.hints,
  solutions: spec.solutions.map(([title, code, note]) => sol(title, `<?php\n${code}\n`, note)),
});

type FnSpec = Omit<FnTask, "template" | "entrypoint">;
type ClassSpec = Omit<FnTask, "template" | "entrypoint"> & { entrypoint: string; templateCode: string };

const specs: FnSpec[] = [
  // ═══════════════ M6 · ООП (7) ═══════════════
  {
    id: 86, module: "M6", title: "Смещение точки", difficulty: 3,
    statement: "Верните ассоциативный массив с координатами точки `$x, $y`, смещённой на `$dx, $dy`: ключи `x` и `y`. В решении используйте анонимный класс с readonly-полями — как в OOP-стиле.",
    signature: "function movedPoint(float $x, float $y, float $dx, float $dy): array",
    tests: [
      [[0, 0, 2, 3], { x: 2.0, y: 3.0 }, true],
      [[1, 1, -1, -1], { x: 0.0, y: 0.0 }, true],
      [[5, 5, 0, 0], { x: 5.0, y: 5.0 }],
      [[10, 20, -5, 4], { x: 5.0, y: 24.0 }],
      [[1.5, 2.5, 0.5, -0.5], { x: 2.0, y: 2.0 }],
      [[0, 0, 10, 10], { x: 10.0, y: 10.0 }],
    ],
    hints: ["Верните `['x' => $x + $dx, 'y' => $y + $dy]`.", "Для OOP-стиля: анонимный `new readonly class { ... }`."],
    solutions: [["Ассоциативный массив", "    return ['x' => $x + $dx, 'y' => $y + $dy];", "Простой вариант."], ["Анонимный класс", "    $p = new readonly class($x, $y) {\n        public function __construct(public float $px, public float $py) {}\n    };\n    return ['x' => $p->px + $dx, 'y' => $p->py + $dy];", "Через readonly-объект."], ["intermediate", "    $nx = $x + $dx;\n    $ny = $y + $dy;\n    return ['x' => $nx, 'y' => $ny];", "С переменными."]],
  },
  {
    id: 87, module: "M6", title: "Инкремент счётчика", difficulty: 3,
    statement: "Верните `$value + 1`. Считайте, что `$value` — текущее значение счётчика.",
    signature: "function counterInc(int $value): int",
    tests: [
      [[0], 1, true],
      [[5], 6, true],
      [[-1], 0],
      [[100], 101],
      [[9], 10],
      [[42], 43],
    ],
    hints: ["Просто `return $value + 1;`.", "Инкремент: `$value++` — но вернуть нужно результат."],
    solutions: [["Сложение", "    return $value + 1;", "Базовый вариант."], ["Префикс", "    return ++$value;", "Префиксный инкремент."], ["через intermediate", "    $next = $value + 1;\n    return $next;", "С переменной."]],
  },
  {
    id: 88, module: "M6", title: "Сумма координат", difficulty: 3,
    statement: "Верните сумму координат точки, переданной ассоциативным массивом с ключами `x` и `y`.",
    signature: "function pointSum(array $p): int",
    tests: [
      [[{ x: 1, y: 2 }], 3, true],
      [[{ x: 0, y: 0 }], 0, true],
      [[{ x: -3, y: 5 }], 2],
      [[{ x: 10, y: 20 }], 30],
      [[{ x: 100, y: -100 }], 0],
      [[{ x: 7, y: 8 }], 15],
    ],
    hints: ["`return $p['x'] + $p['y'];`", "Ключи массива — строки 'x' и 'y'."],
    solutions: [["Сумма", "    return $p['x'] + $p['y'];", "Базовый вариант."], ["через array_sum", "    return array_sum($p);", "Через array_sum."], ["intermediate", "    $result = $p['x'];\n    $result += $p['y'];\n    return $result;", "С переменной."]],
  },
  {
    id: 89, module: "M6", title: "Enum-значение в граммы", difficulty: 3,
    statement: "Функция получает строковое значение enum-кейса: `'s'`, `'m'` или `'l'`. Верните 100/200/300 соответственно. В решении используйте `match`.",
    signature: "function sizeGrams(string $size): int",
    tests: [
      [["s"], 100, true],
      [["m"], 200, true],
      [["l"], 300],
      [["s"], 100],
      [["m"], 200],
      [["l"], 300],
    ],
    hints: ["`match ($size) { 's' => 100, 'm' => 200, 'l' => 300 }`.", "Можно объявить enum Size: string и вызвать Size::from($size)->grams()."],
    solutions: [["match", "    return match ($size) {\n        's' => 100,\n        'm' => 200,\n        'l' => 300,\n    };", "Метод match."], ["через массив", "    return ['s' => 100, 'm' => 200, 'l' => 300][$size];", "Через карту."], ["через enum", "    $map = ['s' => 100, 'm' => 200, 'l' => 300];\n    return $map[$size];", "Через переменную-карту."]],
  },
  {
    id: 90, module: "M6", title: "Площадь квадрата", difficulty: 3,
    statement: "Верните площадь квадрата со стороной `$side` как float. В решении используйте анонимный класс с методом `area(): float` — как в OOP-стиле.",
    signature: "function squareArea(float $side): float",
    tests: [
      [[2.0], 4.0, true],
      [[0.0], 0.0, true],
      [[3.0], 9.0],
      [[1.5], 2.25],
      [[10.0], 100.0],
      [[-2.0], 4.0],
    ],
    hints: ["`return $side * $side;`", "Для OOP-стиля: анонимный класс с readonly-свойством side."],
    solutions: [["Умножение", "    return $side * $side;", "Базовый вариант."], ["анонимный класс", "    $sq = new readonly class($side) {\n        public function __construct(public float $s) {}\n        public function area(): float { return $this->s ** 2; }\n    };\n    return $sq->area();", "Через объект."], ["через abs", "    return abs($side) ** 2;", "Явный модуль."]],
  },
  {
    id: 91, module: "M6", title: "Исключение при делении", difficulty: 3,
    statement: "Функция `safeDiv(int $a, int $b): int` возвращает `$a / $b`, но если `$b === 0`, выбрасывает `DivisionByZeroError`. Тесты содержат только корректные значения.",
    signature: "function safeDiv(int $a, int $b): int",
    tests: [
      [[10, 2], 5, true],
      [[9, 3], 3, true],
      [[7, 2], 3],
      [[-10, 2], -5],
      [[0, 5], 0],
      [[100, 10], 10],
    ],
    hints: ["`if ($b === 0) throw new DivisionByZeroError('...');`", "`intdiv($a, $b)` возвращает целое."],
    solutions: [["intdiv", "    if ($b === 0) throw new DivisionByZeroError('zero');\n    return intdiv($a, $b);", "Целочисленное деление."], ["через '/'", "    if ($b === 0) throw new DivisionByZeroError('zero');\n    return (int) ($a / $b);", "Приведение к int."], ["через assert", "    assert($b !== 0);\n    return intdiv($a, $b);", "Через assert (в зависимости от настроек)."]],
  },
  {
    id: 92, module: "M6", title: "Сравнение чисел", difficulty: 3,
    statement: "Верните -1, если `$a < $b`; 1, если `$a > $b`; 0 если равны. В решении используйте оператор `<=>`.",
    signature: "function cmpNums(int $a, int $b): int",
    tests: [
      [[1, 2], -1, true],
      [[5, 5], 0, true],
      [[10, 3], 1],
      [[-1, 0], -1],
      [[7, 7], 0],
      [[100, -100], 1],
    ],
    hints: ["`return $a <=> $b;`", "Можно через if: меньше → -1, больше → 1."],
    solutions: [["<=>", "    return $a <=> $b;", "Оператор сравнения."], ["через if", "    if ($a < $b) return -1;\n    if ($a > $b) return 1;\n    return 0;", "Явные условия."], ["тернары", "    return $a === $b ? 0 : ($a < $b ? -1 : 1);", "Тернары."]],
  },

  // ═══════════════ M7 · Данные (8) ═══════════════
  {
    id: 93, module: "M7", title: "JSON: список имён", difficulty: 3,
    statement: "В `$json` — массив объектов с полем `name`. Верните список этих имён в порядке появления. Некорректный JSON или не-массив даёт пустой массив.",
    signature: "function jsonNames(string $json): array",
    tests: [
      [['[{"name":"Аня"},{"name":"Бор"}]'], ["Аня", "Бор"], true],
      [["[]"], [], true],
      [["not json"], []],
      [['[{"name":"x"},{"other":1},{"name":"y"}]'], ["x", "y"]],
      [['{"name":"z"}'], []],
      [['[{"name":"a"}]'], ["a"]],
    ],
    hints: ["`json_validate` + `json_decode($json, true)`.", "`array_column($data, 'name')`."],
    solutions: [["array_column", "    if (!json_validate($json)) return [];\n    $data = json_decode($json, true);\n    return is_array($data) ? array_column($data, 'name') : [];", "Через array_column."], ["Цикл", "    if (!json_validate($json)) return [];\n    $data = json_decode($json, true);\n    $out = [];\n    if (is_array($data)) foreach ($data as $row) if (isset($row['name'])) $out[] = $row['name'];\n    return $out;", "Явный обход."], ["array_reduce", "    if (!json_validate($json)) return [];\n    $data = json_decode($json, true) ?: [];\n    return array_reduce($data, fn($acc, $r) => [...$acc, ...(isset($r['name']) ? [$r['name']] : [])], []);", "Свёртка."]],
  },
  {
    id: 94, module: "M7", title: "JSON: максимальное поле", difficulty: 3,
    statement: "В `$json` — массив объектов с числовым полем `$field`. Верните максимальное значение поля или `null`, если данных нет.",
    signature: "function jsonMax(string $json, string $field): ?float",
    tests: [
      [['[{"v":1},{"v":5},{"v":3}]', "v"], 5.0, true],
      [['[]', "v"], null, true],
      [["bad", "v"], null],
      [['[{"v":-2},{"v":-1}]', "v"], -1.0],
      [['[{"v":10}]', "v"], 10.0],
      [['[{"other":9},{"v":2}]', "v"], 2.0],
    ],
    hints: ["`array_column($data, $field)` и `max()` (для непустого массива).", "Проверьте `json_validate`."],
    solutions: [["max", "    if (!json_validate($json)) return null;\n    $data = json_decode($json, true);\n    if (!is_array($data)) return null;\n    $values = array_column($data, $field);\n    return $values ? (float) max($values) : null;", "Через max."], ["Цикл", "    if (!json_validate($json)) return null;\n    $data = json_decode($json, true);\n    $max = null;\n    if (is_array($data)) foreach ($data as $row) {\n        if (isset($row[$field])) {\n            $v = (float) $row[$field];\n            if ($max === null || $v > $max) $max = $v;\n        }\n    }\n    return $max;", "Явный максимум."], ["rsort", "    if (!json_validate($json)) return null;\n    $data = json_decode($json, true) ?: [];\n    $values = array_column($data, $field);\n    rsort($values);\n    return $values ? (float) $values[0] : null;", "Через сортировку."]],
  },
  {
    id: 95, module: "M7", title: "CSV: количество колонок", difficulty: 3,
    statement: "Верните число колонок в первой строке CSV `$csv` (с учётом кавычек). Пустая строка даёт 0.",
    signature: "function csvColumnCount(string $csv): int",
    tests: [
      [["a,b,c\n1,2,3"], 3, true],
      [[""], 0, true],
      [['"x,y",z'], 2],
      [["single"], 1],
      [["a,b\r\n1,2"], 2],
      [["1,2,3,4,5"], 5],
    ],
    hints: ["`str_getcsv($firstLine)`.", "Первую строку можно взять через `explode(\"\\n\", trim($csv))[0]`."],
    solutions: [["str_getcsv", "    $csv = trim($csv);\n    if ($csv === '') return 0;\n    $lines = preg_split('/\\R/u', $csv) ?: [];\n    return count(str_getcsv($lines[0]));", "Через str_getcsv."], ["fgetcsv", "    $h = fopen('php://temp', 'r+');\n    fwrite($h, $csv);\n    rewind($h);\n    $row = fgetcsv($h) ?: [];\n    fclose($h);\n    return count($row);", "Через поток."], ["explode + str_getcsv", "    $csv = trim($csv);\n    if ($csv === '') return 0;\n    $first = preg_split('/\\R/u', $csv) ?: [];\n    return count(str_getcsv($first[0]));", "Упрощённо (без кавычек)."]],
  },
  {
    id: 96, module: "M7", title: "PDO: количество пользователей", difficulty: 3,
    statement: "Используя внедряемую фикстуру PDO (таблица users с полями id, name, age), верните количество пользователей старше `$age`. Параметр `$db` инжектится песочницей и не занимает место в аргументах теста.",
    signature: "function countOlder(PDO $db, int $age): int",
    tests: [
      [[20], 3, true],   // age > 20: Борис 30, Вика 40, Дина 35
      [[0], 5, true],    // все пятеро
      [[40], 0],         // никто старше 40
      [[35], 1],         // Вика 40
      [[30], 2],         // Вика 40, Дина 35
      [[19], 5],         // все
    ],
    hints: ["Подготовленный запрос: `$db->prepare('SELECT COUNT(*) FROM users WHERE age > ?')`.", "`$stmt->execute([$age]); return (int) $stmt->fetchColumn();`"],
    solutions: [["prepare", "    $stmt = $db->prepare('SELECT COUNT(*) FROM users WHERE age > ?');\n    $stmt->execute([$age]);\n    return (int) $stmt->fetchColumn();", "Параметризованный запрос."], ["query с quote", "    $sql = 'SELECT COUNT(*) FROM users WHERE age > ' . $db->quote((string) $age);\n    return (int) $db->query($sql)->fetchColumn();", "Через quote."], ["fetchAll", "    $stmt = $db->prepare('SELECT id FROM users WHERE age > ?');\n    $stmt->execute([$age]);\n    return count($stmt->fetchAll());", "Через список строк."]],
  },
  {
    id: 97, module: "M7", title: "PDO: имена по возрасту", difficulty: 3,
    statement: "Используя фикстуру PDO, верните отсортированный по id список имён пользователей с возрастом ровно `$age`.",
    signature: "function namesByAge(PDO $db, int $age): array",
    tests: [
      [[20], ["Аня", "Глеб"], true],
      [[0], [], true],
      [[30], ["Борис"]],
      [[40], ["Вика"]],
      [[35], ["Дина"]],
      [[99], []],
    ],
    hints: ["`SELECT name FROM users WHERE age = ? ORDER BY id`", "`fetchAll(PDO::FETCH_COLUMN)`."],
    solutions: [["FETCH_COLUMN", "    $stmt = $db->prepare('SELECT name FROM users WHERE age = ? ORDER BY id');\n    $stmt->execute([$age]);\n    return $stmt->fetchAll(PDO::FETCH_COLUMN);", "Через FETCH_COLUMN."], ["Цикл", "    $stmt = $db->prepare('SELECT name FROM users WHERE age = ? ORDER BY id');\n    $stmt->execute([$age]);\n    $out = [];\n    foreach ($stmt as $row) $out[] = $row['name'];\n    return $out;", "Явный обход."], ["fetchAll", "    $stmt = $db->prepare('SELECT name FROM users WHERE age = ? ORDER BY id');\n    $stmt->execute([$age]);\n    return array_column($stmt->fetchAll(PDO::FETCH_ASSOC), 'name');", "Через array_column."]],
  },
  {
    id: 98, module: "M7", title: "query-параметры", difficulty: 3,
    statement: "Разберите query-строку `$q` (без `?`) в ассоциативный массив. Повтор ключа заменяет предыдущее значение. В отличие от задачи 37, значения НЕ декодируются — верните как есть.",
    signature: "function parseRawQuery(string $q): array",
    tests: [
      [["a=1&b=2"], { a: "1", b: "2" }, true],
      [[""], [], true],
      [["a=1&a=2"], { a: "2" }],
      [["x="], { x: "" }],
      [["a%20b=c"], { "a%20b": "c" }],
      [["flag"], { flag: "" }],
    ],
    hints: ["`explode('&', $q)`, затем `explode('=', $part, 2)`.", "Не вызывайте urldecode — значения остаются сырыми."],
    solutions: [["explode", "    $out = [];\n    foreach (explode('&', $q) as $part) {\n        if ($part === '') continue;\n        $pair = explode('=', $part, 2);\n        $out[$pair[0]] = $pair[1] ?? '';\n    }\n    return $out;", "Прямой разбор."], ["explode через array_combine", "    $pairs = array_filter(explode('&', $q), fn($p) => $p !== '');\n    $keys = $values = [];\n    foreach ($pairs as $p) {\n        $pair = array_pad(explode('=', $p, 2), 2, '');\n        $keys[] = $pair[0];\n        $values[] = $pair[1];\n    }\n    return $keys ? array_combine($keys, $values) : [];", "parse_str (искажает ключи)."], ["array_reduce", "    return array_reduce(explode('&', $q), function ($acc, $p) {\n        if ($p === '') return $acc;\n        [$k, $v] = array_pad(explode('=', $p, 2), 2, '');\n        $acc[$k] = $v;\n        return $acc;\n    }, []);", "Свёртка."]],
  },
  {
    id: 99, module: "M7", title: "Base64: размер данных", difficulty: 3,
    statement: "Верните количество байт в данных, закодированных в `$b64` (base64). Некорректный base64 даёт 0.",
    signature: "function decodedSize(string $b64): int",
    tests: [
      [["aGVsbG8="], 5, true],
      [[""], 0, true],
      [["AAA="], 2],
      [["QUJD"], 3],
      [["!!!"], 0],
      [["cGhw"], 3],
    ],
    hints: ["`base64_decode($b64, true)` — строгое декодирование.", "`strlen` результата или 0 при false."],
    solutions: [["base64_decode", "    $raw = base64_decode($b64, true);\n    return $raw === false ? 0 : strlen($raw);", "Строгий режим."], ["через regex", "    if (!preg_match('/^[A-Za-z0-9+\\/]*={0,2}$/', $b64)) return 0;\n    $raw = base64_decode($b64, true);\n    return $raw === false ? 0 : strlen($raw);", "С проверкой формата."], ["через intdiv", "    $raw = base64_decode($b64, true);\n    if ($raw === false) return 0;\n    return strlen($raw);", "То же через длину."]],
  },
  {
    id: 100, module: "M7", title: "CSV-строки: сборка", difficulty: 3,
    statement: "Верните CSV-строку (одна строка) из массива значений `$row`: значения, содержащие запятую или кавычку, заключаются в двойные кавычки с удвоением внутренних кавычек. Разделитель — запятая.",
    signature: "function toCsv(array $row): string",
    tests: [
      [[["a", "b"]], "a,b", true],
      [[[]], "", true],
      [[["x,y", "z"]], '"x,y",z'],
      [[['a"b']], '"a""b"'],
      [[["", "x"]], ",x"],
      [[["1", "2", "3"]], "1,2,3"],
    ],
    hints: ["`fputcsv` пишет в поток — можно использовать `php://temp`.", "Вручную: добавляйте кавычки если `str_contains($v, ',') || str_contains($v, '\"')`."],
    solutions: [["fputcsv", "    $h = fopen('php://temp', 'r+');\n    fputcsv($h, $row);\n    rewind($h);\n    $line = stream_get_contents($h);\n    fclose($h);\n    return rtrim($line, \"\\r\\n\");", "Надёжно через поток."], ["implode+escaping", "    $out = array_map(function ($v) {\n        return str_contains((string) $v, ',') || str_contains((string) $v, '\"')\n            ? '\"' . str_replace('\"', '\"\"', (string) $v) . '\"'\n            : (string) $v;\n    }, $row);\n    return implode(',', $out);", "Ручное экранирование."], ["array_map+str_replace", "    return implode(',', array_map(fn($v) => (str_contains((string)$v, ',') || str_contains((string)$v, '\"')) ? '\"'.str_replace('\"','\"\"',(string)$v).'\"' : (string)$v, $row));", "Компактный вариант."]],
  },
];

export const TASKS_4: SeedTask[] = specs.map(fn);
