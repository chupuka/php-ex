/**
 * Дополнительные экраны теории (54 → 100): расширение M0–M7.
 * Каждый экран: заголовок, тело (Markdown), запускаемый PHP-пример, 3 тезиса.
 */
import type { SeedScreen } from "./theory";

const php = (...lines: string[]) => `<?php\ndeclare(strict_types=1);\n${lines.join("\n")}\n`;

interface Spec {
  module: string;
  title: string;
  body: string;
  code: string;
  points: [string, string, string];
}

const specs: Spec[] = [
  // ═══════════ M0 (5) ═══════════
  { module: "M0", title: "echo и print", body: "`echo` — конструкция, принимает несколько аргументов через запятую и не возвращает значение. `print` — выражение, возвращает `1`.", code: php('echo "a", "b", "\\n";', 'print("c\\n");'), points: ["`echo` быстрее и поддерживает несколько аргументов.", "`print` возвращает 1.", "Оба выводят в stdout без перевода строки."] },
  { module: "M0", title: "Комментарии", body: "`//` и `#` — однострочные комментарии, `/* ... */` — многострочные. Комментарии не попадают в результат.", code: php('// однострочный', '# альтернатива', '/* многострочный', '   комментарий */', 'echo "ok\\n";'), points: ["`//` — самый распространённый стиль.", "`/* */` для блоков.", "Комментарии игнорируются раннером."] },
  { module: "M0", title: "Перевод строки", body: "В двойных кавычках `\\n` — перевод строки, `\\t` — табуляция, `\\\\` — обратный слеш. В одинарных — только `\\\\` и `\\'`.", code: php('echo "первая\\nвторая\\n";', 'echo \'\\n не перевод\\n\';'), points: ["`\\n` работает только в `\"\"`.", "`\\\\` — экранированный слеш.", "Для вывода используйте `PHP_EOL`."] },
  { module: "M0", title: "isset и empty", body: "`isset()` проверяет, что переменная существует и не `null`. `empty()` дополнительно считает пустыми `0`, `'0'`, `''`, `[]`, `false`.", code: php('$x = 0;', 'var_dump(isset($x), empty($x));', 'var_dump(isset($y));'), points: ["`isset` — только null/non-null.", "`empty` — шире проверка.", "Неопределённая переменная в `isset` — без ошибки."] },
  { module: "M0", title: "die и exit", body: "`die('message')` и `exit('message')` завершают скрипт и выводят сообщение. В judge досрочный выход прерывает тест.", code: php('echo "до\\n";', '// die("стоп");', 'echo "после\\n";'), points: ["`die` = `exit`.", "Код выхода — 0 при успехе.", "В judge досрочный exit приводит к RE."] },

  // ═══════════ M1 (6) ═══════════
  { module: "M1", title: "Тип float", body: "`float` — число с плавающей точкой. Сравнивайте на равенство с точностью: `abs($a - $b) < 1e-9`.", code: php('$a = 0.1 + 0.2;', 'var_dump($a, abs($a - 0.3) < 1e-9);'), points: ["`0.1 + 0.2 !== 0.3`.", "Используйте epsilon.", "Judge сравнивает float с 1e-9."] },
  { module: "M1", title: "Тип null", body: "`null` — единственное значение типа `null`. `?int` означает `int|null`.", code: php('$x = null;', 'var_dump(is_null($x), $x ?? "по умолчанию");'), points: ["`?T` = `T|null`.", "`is_null()` или `$x === null`.", "`??` проверяет только null."] },
  { module: "M1", title: "Оператор ?:", body: "`?:` — сокращённый тернарник: `$a ?: $b` вернёт `$a`, если он truthy, иначе `$b`.", code: php('echo (0 ?: "ноль"), " ", ("x" ?: "пусто"), "\\n";'), points: ["`0`, `''`, `[]` — falsy.", "Отличается от `??`.", "Удобно для значений по умолчанию."] },
  { module: "M1", title: "Инкремент", body: "`$i++` (постфикс) возвращает старое значение, `++$i` (префикс) — новое. В циклах разницы нет.", code: php('$i = 5;', 'echo $i++, " ", $i, " ", ++$i, "\\n";'), points: ["Постфикс возвращает до изменения.", "Префикс — после.", "Для `$i += 1` разницы нет."] },
  { module: "M1", title: "Побитовый сдвиг", body: "`<<` и `>>` сдвигают биты числа. `1 << 3` = 8, `16 >> 2` = 4.", code: php('echo (1 << 3), " ", (16 >> 2), "\\n";'), points: ["`<< n` — умножение на 2ⁿ.", "`>> n` — деление на 2ⁿ.", "Работает только с целыми."] },
  { module: "M1", title: "Классы символов", body: "`ctype_digit()`, `ctype_alpha()`, `ctype_alnum()` проверяют категории символов строки. Для кириллицы нужны регулярки с `/u`.", code: php('var_dump(ctype_digit("123"), ctype_alpha("abc"), ctype_digit("12a"));'), points: ["`ctype_*` — для ASCII.", "Пустая строка → false.", "Для UTF-8 — `preg_match` с `u`."] },

  // ═══════════ M2 (6) ═══════════
  { module: "M2", title: "switch", body: "`switch` сравнивает выражение с каждым `case` нестрого (`==`). Нужен `break`, иначе выполнение «провалится» дальше.", code: php('$x = 2;', 'switch ($x) {', '    case 1: echo "один"; break;', '    case 2: echo "два"; break;', '    default: echo "другое";', '}'), points: ["Забытый `break` — частая ошибка.", "Сравнение нестрогое — используйте `match`.", "`default` — как `else`."] },
  { module: "M2", title: "match", body: "`match` сравнивает строго (`===`), возвращает значение и не требует `break`. `default` обязателен при неполном покрытии.", code: php('$x = "b";', 'echo match ($x) { "a" => 1, "b" => 2, default => 0 }, "\\n";'), points: ["Строгое сравнение.", "Возвращает значение.", "Несколько значений через запятую."] },
  { module: "M2", title: "foreach по ссылке", body: "`foreach ($a as &$v)` позволяет менять элементы массива. После цикла `$v` остаётся ссылкой — его нужно `unset()`.", code: php('$a = [1, 2, 3];', 'foreach ($a as &$v) { $v *= 2; }', 'unset($v);', 'echo implode(",", $a), "\\n";'), points: ["`&$v` — изменение на месте.", "`unset($v)` обязателен.", "Или обходите по ключу."] },
  { module: "M2", title: "continue 2", body: "`continue` и `break` принимают числовой уровень вложенности. `continue 2` продолжает внешний цикл.", code: php('for ($i = 0; $i < 3; $i++) {', '    for ($j = 0; $j < 3; $j++) {', '        if ($j === 1) continue 2;', '        echo "$i$j ";', '    }', '}'), points: ["`break 2` выходит из двух циклов.", "Уровень считается от 1.", "Часто заменяется флагом."] },
  { module: "M2", title: "do-while", body: "`do { ... } while ($cond);` выполняет тело хотя бы один раз — условие проверяется после шага.", code: php('$i = 0;', 'do { echo $i; $i++; } while ($i < 3);', 'echo "\\n";'), points: ["Тело — минимум один раз.", "Условие после шага.", "Отличается от `while`."] },
  { module: "M2", title: "Генераторы", body: "`yield` превращает функцию в генератор — она возвращает значения по одному, не выделяя весь массив.", code: php('function gen(): Generator {', '    for ($i = 0; $i < 3; $i++) yield $i;', '}', 'foreach (gen() as $v) echo $v, " ";', 'echo "\\n";'), points: ["`yield` вместо `return`.", "Экономия памяти.", "Работает в `foreach`."] },

  // ═══════════ M3 (5) ═══════════
  { module: "M3", title: "Возвращаемые типы", body: "После двоеточия указывается тип возврата: `int`, `float`, `string`, `bool`, `array`, `void`, `never`, `mixed`. При `strict_types=1` приведение не производится.", code: php('function f(int $x): float { return $x / 2; }', 'echo f(5), "\\n";'), points: ["`void` — без возврата.", "`never` — всегда бросает/выходит.", "`mixed` — любой тип."] },
  { module: "M3", title: "По ссылке", body: "`function f(&$x)` принимает аргумент по ссылке и может изменить оригинал. В judge такие функции не используются — побочные эффекты не сравниваются.", code: php('function inc(&$x): void { $x++; }', '$n = 5; inc($n);', 'echo $n, "\\n";'), points: ["`&` в параметре — ссылка.", "Изменяет переданную переменную.", "Избегайте в задачах judge."] },
  { module: "M3", title: "first-class callable", body: "Синтаксис `strlen(...)` создаёт `Closure` из функции без её вызова. Это основа partial function application (PHP 8.5).", code: php('$len = strlen(...);', 'echo $len("php"), "\\n";'), points: ["`f(...)` — замыкание.", "Работает с методами: `$obj->m(...)`.", "База для PFA."] },
  { module: "M3", title: "Partial application", body: "PHP 8.5: `f(1, ?, 3)` возвращает замыкание с одним незаполненным аргументом. `?` — плейсхолдер.", code: php('function volume(int $w, int $h, int $d): int { return $w * $h * $d; }', '$box = volume(2, ?, 4);', 'echo $box(3), "\\n";'), points: ["`?` — плейсхолдер аргумента.", "Возвращает `Closure`.", "Доступно с PHP 8.5."] },
  { module: "M3", title: "Атрибуты", body: "Атрибуты — метаданные в виде `#[Attr(...])`. Читаются через ReflectionAttribute. Встроенные: `#[Override]`, `#[Deprecated]`.", code: php('#[Deprecated("старый API")]', 'function old(): int { return 1; }', 'echo old(), "\\n";'), points: ["`#[...]` — синтаксис атрибута.", "Не влияют на выполнение.", "Читаются через Reflection."] },

  // ═══════════ M4 (6) ═══════════
  { module: "M4", title: "Ключи массива", body: "Ключами могут быть `int` и `string`. Числовые строки автоматически приводятся к int: `'5'` → `5`.", code: php('$a = ["5" => "пять", "x" => "икс"];', 'var_dump(array_keys($a));'), points: ["`'5'` становится `5`.", "'01' остаётся строкой.", "Порядок вставки сохраняется."] },
  { module: "M4", title: "array_key_exists", body: "В отличие от `isset()`, `array_key_exists()` возвращает `true` для ключа со значением `null`.", code: php('$a = ["k" => null];', 'var_dump(isset($a["k"]), array_key_exists("k", $a));'), points: ["`isset` → false для null.", "`array_key_exists` → true.", "Важно для кэшей."] },
  { module: "M4", title: "Сортировка массивов", body: "`sort()` сортирует значения и переиндексирует ключи, `asort()` сохраняет ключи, `ksort()` сортирует по ключам, `rsort()` — по убыванию.", code: php('$a = [3 => "c", 1 => "a", 2 => "b"];', 'asort($a);', 'echo implode(",", $a), "\\n";'), points: ["`sort` теряет ключи.", "`asort` сохраняет ключи.", "`usort` — компаратор."] },
  { module: "M4", title: "array_column", body: "`array_column($rows, $field)` извлекает колонку из массива строк. Третий аргумент — ключ для результата.", code: php('$rows = [["id" => 1, "name" => "Аня"], ["id" => 2, "name" => "Бор"]];', 'echo implode(",", array_column($rows, "name")), "\\n";'), points: ["Второй аргумент — поле.", "Третий — ключ результата.", "Пропускает строки без поля."] },
  { module: "M4", title: "Распаковка [...$a]", body: "Оператор `...` распаковывает массив в список аргументов или другой массив (PHP 7.4+ для строковых ключей).", code: php('$a = [1, 2];', '$b = [...$a, 3];', 'echo implode(",", $b), "\\n";'), points: ["`[...$a, 4]` — новый массив.", "`f(...$args)` — аргументы.", "Строковые ключи перезаписывают."] },
  { module: "M4", title: "array_search", body: "`array_search($needle, $haystack, true)` ищет значение и возвращает ключ или `false`. Третий аргумент — строгое сравнение.", code: php('$a = ["a", "b", "c"];', 'var_dump(array_search("b", $a, true));'), points: ["`false` если не найдено.", "Строгий режим рекомендуется.", "Ключ может быть `0` — проверяйте `=== false`."] },

  // ═══════════ M5 (6) ═══════════
  { module: "M5", title: "mb_* функции", body: "`mb_strlen`, `mb_substr`, `mb_strtolower` учитывают UTF-8. Обычные `strlen`, `substr`, `strtolower` считают байты.", code: php('echo strlen("Привет"), " ", mb_strlen("Привет"), "\\n";'), points: ["`mb_strlen` — символы.", "`strlen` — байты.", "Модуль mbstring в раннере."] },
  { module: "M5", title: "substr", body: "`substr($s, $start, $length)` — подстрока. Отрицательный `$start` считается с конца строки.", code: php('echo substr("abcdef", 1, 3), " ", substr("abcdef", -2), "\\n";'), points: ["Индексы с нуля.", "Отрицательный start — с конца.", "Для UTF-8 — `mb_substr`."] },
  { module: "M5", title: "str_replace с массивами", body: "`str_replace($from, $to, $s)` принимает массивы шаблонов и замен — замены применяются последовательно.", code: php('echo str_replace(["a", "b"], ["1", "2"], "a-b-a"), "\\n";'), points: ["Массивы — по позициям.", "Замены применяются по очереди.", "`strtr` работает с картой."] },
  { module: "M5", title: "Якоря регулярки", body: "`^` — начало строки, `$` — конец. Без них `preg_match` ищет совпадение в любом месте.", code: php('var_dump(preg_match("/^abc$/", "abc"), preg_match("/abc/", "xabcx"));'), points: ["`^...$` — полное совпадение.", "`\\A` / `\\z` — жёсткие якоря.", "`preg_match` возвращает 0/1."] },
  { module: "M5", title: "Жадность", body: "Квантификаторы `*`, `+` жадные — захватывают максимум. `?` после них делает их ленивыми.", code: php('preg_match(\'/<(.+)>(.*)<\\/.*>/\', "<b>жир</b>", $m);', 'echo $m[1], " ", $m[2], "\\n";'), points: [".* жадно захватывает до последнего `>`.", "Ленивый вариант — `.*?`.", "Используйте классы вместо `.`."] },
  { module: "M5", title: "preg_split", body: "`preg_split($pattern, $s, -1, PREG_SPLIT_NO_EMPTY)` делит строку по регулярке и убирает пустые части.", code: php('$parts = preg_split("/\\s+/", "  a  b c ", -1, PREG_SPLIT_NO_EMPTY);', 'echo implode("|", $parts), "\\n";'), points: ["Флаг `PREG_SPLIT_NO_EMPTY`.", "Регулярка как разделитель.", "Для UTF-8 добавьте `u`."] },

  // ═══════════ M6 (6) ═══════════
  { module: "M6", title: "Видимость", body: "`public`, `protected`, `private` — модификаторы доступа. Свойства по умолчанию `public`.", code: php('class Box {', '    public $a = 1;', '    private $b = 2;', '    public function get(): int { return $this->b; }', '}', 'echo (new Box())->get(), "\\n";'), points: ["`private` — только внутри класса.", "`protected` — плюс наследники.", "Обращение к private извне — Error."] },
  { module: "M6", title: "Статические члены", body: "`static`-свойства и методы принадлежат классу, а не объекту. Доступ — `Class::$prop`, `self::method()`.", code: php('class Counter {', '    public static int $count = 0;', '    public static function inc(): int { return ++self::$count; }', '}', 'echo Counter::inc(), " ", Counter::inc(), "\\n";'), points: ["`self::` — текущий класс.", "`static::` — позднее связывание.", "Одно значение на всех объектах."] },
  { module: "M6", title: "Константы класса", body: "`const` внутри класса объявляет константу. Доступ — `self::NAME` или `Class::NAME`. Типизированные константы — с PHP 8.3.", code: php('class Config {', '    public const string VERSION = "8.6";', '}', 'echo Config::VERSION, "\\n";'), points: ["Константы не изменяются.", "Типизированные — с PHP 8.3.", "`self::` внутри класса."] },
  { module: "M6", title: "Магические методы", body: "`__construct()`, `__toString()`, `__get()`, `__call()` — магические методы, вызываемые автоматически.", code: php('class S {', '    public function __construct(private string $v) {}', '    public function __toString(): string { return $this->v; }', '}', 'echo new S("php"), "\\n";'), points: ["`__toString` для приведения к строке.", "`__get`/`__set` для доступа к полям.", "Избегайте злоупотребления."] },
  { module: "M6", title: "Трейты", body: "`trait` — повторно используемый набор методов. Подключается через `use TraitName;` внутри класса.", code: php('trait Loggable {', '    public function log(string $m): string { return "[LOG] $m"; }', '}', 'class Service { use Loggable; }', 'echo (new Service())->log("ok"), "\\n";'), points: ["`use` внутри класса — трейт.", "Приоритет: класс > трейт > родитель.", "Конфликт — `insteadof`."] },
  { module: "M6", title: "Клонирование", body: "`clone` создаёт неглубокую копию объекта. `__clone()` позволяет скорректировать копию. PHP 8.5 добавил `clone($obj, [...])`.", code: php('class A { public function __construct(public int $v) {}', '    public function copy(int $v): A { return clone($this, ["v" => $v]); }', '}', 'echo (new A(1))->copy(2)->v, "\\n";'), points: ["`clone` — поверхностная копия.", "`__clone()` — хук копирования.", "`clone with` — с PHP 8.5."] },

  // ═══════════ M7 (6) ═══════════
  { module: "M7", title: "json_encode флаги", body: "`JSON_UNESCAPED_UNICODE` сохраняет кириллицу, `JSON_PRETTY_PRINT` добавляет отступы, `JSON_THROW_ON_ERROR` бросает исключение при ошибке.", code: php('echo json_encode(["к" => "знач"], JSON_UNESCAPED_UNICODE), "\\n";'), points: ["Флаги объединяются через `|`.", "`JSON_THROW_ON_ERROR` — исключение.", "`json_last_error()` для диагностики."] },
  { module: "M7", title: "json_decode ассоциативно", body: "Второй аргумент `true` превращает объекты в массивы. Без него получаются `stdClass`.",
  code: php('$o = json_decode(\'{"a":1}\');', '$a = json_decode(\'{"a":1}\', true);', 'echo $o->a, " ", $a["a"], "\\n";'), points: ["`true` → массивы.", "Без `true` → `stdClass`.", "Проверяйте `json_last_error()`."] },
  { module: "M7", title: "CSV и fgetcsv", body: "`fgetcsv()` разбирает CSV-строку из потока с учётом кавычек и CRLF. Для строки — `php://temp`.", code: php('$h = fopen("php://temp", "r+");', 'fwrite($h, "a,b\\n1,2\\n");', 'rewind($h);', 'while (($row = fgetcsv($h)) !== false) echo implode("|", $row), "\\n";'), points: ["Работает с кавычками.", "CRLF обрабатывается.", "Закрывайте поток."] },
  { module: "M7", title: "PDO FETCH режимы", body: "`PDO::FETCH_ASSOC` — ассоциативный массив, `FETCH_NUM` — индексы, `FETCH_COLUMN` — одна колонка, `FETCH_OBJ` — объект.", code: php('$db = new PDO("sqlite::memory:");', '$db->exec("CREATE TABLE t (id INTEGER, name TEXT)");', '$db->exec("INSERT INTO t VALUES (1, \'Аня\')");', 'echo $db->query("SELECT name FROM t")->fetchColumn(), "\\n";'), points: ["`FETCH_ASSOC` — по именам полей.", "`FETCH_COLUMN` — первая колонка.", "Режим — аргумент `fetchAll()`."] },
  { module: "M7", title: "Подготовленные запросы", body: "`prepare()` + `execute([...])` защищают от SQL-инъекций. Плейсхолдеры `?` (позиционные) или `:name` (именованные).", code: php('$db = new PDO("sqlite::memory:");', '$db->exec("CREATE TABLE t (n INTEGER)");', '$st = $db->prepare("INSERT INTO t VALUES (?)");', '$st->execute([42]);', 'echo $db->query("SELECT n FROM t")->fetchColumn(), "\\n";'), points: ["Никогда не подставляйте строку напрямую.", "`?` — позиционный плейсхолдер.", "`:name` — именованный."] },
  { module: "M7", title: "Потоки php://", body: "`php://temp` — временный поток в памяти (с swap на диск), `php://memory` — только в памяти. Полезны для CSV без файлов.", code: php('$h = fopen("php://temp", "r+");', 'fwrite($h, "test");', 'rewind($h);', 'echo stream_get_contents($h), "\\n";'), points: ["`php://temp` — память + файл.", "`php://memory` — только память.", "Закрывайте `fclose()`."] },
];

/** Нумеруем экраны внутри модуля, продолжая существующие idx. */
const nextIdx: Record<string, number> = { M0: 7, M1: 7, M2: 7, M3: 8, M4: 7, M5: 7, M6: 11, M7: 8 };

export const THEORY_MORE: SeedScreen[] = specs.map((spec) => ({
  module: spec.module,
  idx: nextIdx[spec.module]++,
  title: spec.title,
  body: spec.body,
  code: spec.code,
  points: [...spec.points],
}));
