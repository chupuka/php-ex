/** Эталонные решения из seed (FR: 3 эталона на задачу); e2e не зависит от API решений. */
export const SOLUTIONS: Record<number, string> = {
  1: `<?php\nfunction hello(): string {\n    return 'Hello, PHP!';\n}`,
  2: `<?php\nfunction add(int $a, int $b): int {\n    return $a + $b;\n}`,
  3: `<?php\nfunction greet(string $name): string {\n    return 'Привет, ' . $name . '!';\n}`,
  4: `<?php\nfunction area(int $w, int $h): int {\n    if ($w <= 0 || $h <= 0) { return 0; }\n    return $w * $h;\n}`,
  20: `<?php\nfunction sumEven(array $nums): int {\n    $sum = 0;\n    foreach ($nums as $n) {\n        if ($n % 2 === 0) { $sum += $n; }\n    }\n    return $sum;\n}`,
};
