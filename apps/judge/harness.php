<?php

declare(strict_types=1);

/**
 * harness judge — протокол PRD §7.3.
 * Читает JSON {code_path, entrypoint, args} на stdin, печатает ровно один JSON.
 */

function emit(array $payload): never
{
    fwrite(STDOUT, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
    exit(0);
}

function makePdo(): PDO
{
    $db = new PDO('sqlite::memory:');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec('CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)');
    $insert = $db->prepare('INSERT INTO users (id, name, age) VALUES (?, ?, ?)');
    foreach ([[1, 'Аня', 20], [2, 'Борис', 30], [3, 'Вика', 40], [4, 'Глеб', 20], [5, 'Дина', 35]] as $row) {
        $insert->execute($row);
    }
    return $db;
}

/** Приведение аргументов по типам параметров: PDO, enum, классы из массивов. */
function mapArgs(ReflectionFunctionAbstract $callable, array $args): array
{
    $mapped = [];
    $index = 0;
    foreach ($callable->getParameters() as $parameter) {
        $type = $parameter->getType();

        // PDO внедряется песочницей и не занимает место в аргументах теста (задача 40).
        if ($type instanceof ReflectionNamedType && $type->getName() === 'PDO') {
            $mapped[] = makePdo();
            continue;
        }

        if ($parameter->isVariadic()) {
            foreach (array_slice($args, $index) as $rest) {
                $mapped[] = $rest;
            }
            $index = count($args);
            continue;
        }

        if ($index >= count($args)) {
            if (!$parameter->isOptional()) {
                throw new ArgumentCountError("missing argument \${$parameter->getName()}");
            }
            continue; // сохраняем значение по умолчанию
        }
        $arg = $args[$index++];

        if ($type instanceof ReflectionNamedType && !$type->isBuiltin()) {
            $name = $type->getName();
            if (is_subclass_of($name, BackedEnum::class)) {
                $mapped[] = $name::from($arg);
                continue;
            }
            if (is_array($arg)) {
                $class = new ReflectionClass($name);
                $constructor = $class->getConstructor();
                $mapped[] = $constructor
                    ? $class->newInstanceArgs(array_values($arg))
                    : $class->newInstance();
                continue;
            }
        }
        $mapped[] = $arg;
    }
    return $mapped;
}

$raw = stream_get_contents(STDIN);
$request = json_decode($raw !== false ? $raw : '', true);
if (!is_array($request) || !isset($request['code_path'], $request['entrypoint'])) {
    emit(['ok' => false, 'error' => 'invalid harness request', 'stdout' => '', 'stderr' => '', 'ms' => 0]);
}

$started = hrtime(true);
ob_start();
$value = null;
$error = null;

try {
    require_once $request['code_path'];

    $entrypoint = (string) $request['entrypoint'];
    $args = is_array($request['args'] ?? null) ? $request['args'] : [];

    if (str_contains($entrypoint, '.')) {
        // Классовые задачи: Class.method / Class.property.
        [$className, $member] = explode('.', $entrypoint, 2);
        $class = new ReflectionClass($className);
        $constructorArgs = ($args !== [] && is_array($args[0])) ? array_values($args[0]) : $args;
        $rest = ($args !== [] && is_array($args[0])) ? array_slice($args, 1) : [];
        $object = $class->newInstanceArgs($constructorArgs);

        if ($class->hasMethod($member)) {
            $method = $class->getMethod($member);
            $value = $method->invokeArgs($object, mapArgs($method, $rest));
        } elseif ($class->hasProperty($member)) {
            $value = $object->{$member};
        } else {
            throw new RuntimeException("entrypoint {$entrypoint} not found");
        }
    } elseif (!function_exists($entrypoint)) {
        throw new RuntimeException("entrypoint {$entrypoint} not found");
    } else {
        $function = new ReflectionFunction($entrypoint);
        $value = $function->invokeArgs(mapArgs($function, $args));

        // Задача 19: entrypoint возвращает замыкание, judge вызывает его остальными аргументами.
        $parameterCount = $function->getNumberOfParameters();
        if ($value instanceof Closure && count($args) > $parameterCount) {
            $value = $value(...array_slice($args, $parameterCount));
        }
    }
} catch (Throwable $exception) {
    $error = get_class($exception) . ': ' . $exception->getMessage();
}

$stdout = (string) ob_get_clean();
$ms = (int) round((hrtime(true) - $started) / 1_000_000);

if ($error !== null) {
    emit(['ok' => false, 'error' => $error, 'stdout' => $stdout, 'stderr' => '', 'ms' => $ms]);
}
emit(['ok' => true, 'value' => $value, 'stdout' => $stdout, 'stderr' => '', 'ms' => $ms]);
