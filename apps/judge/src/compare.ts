/** Сравнение PRD §7.3: json_encode-структура, float с точностью 1e-9. */
export function compareValues(expected: unknown, got: unknown): boolean {
  if (typeof expected === "number" && typeof got === "number") {
    if (Number.isFinite(expected) && Number.isFinite(got)) {
      return Math.abs(expected - got) <= 1e-9;
    }
    return Object.is(expected, got);
  }
  if (Array.isArray(expected) || Array.isArray(got)) {
    if (!Array.isArray(expected) || !Array.isArray(got)) return false;
    return expected.length === got.length && expected.every((value, index) => compareValues(value, got[index]));
  }
  if (isRecord(expected) && isRecord(got)) {
    const left = Object.keys(expected);
    const right = Object.keys(got);
    if (left.length !== right.length) return false;
    return left.every((key) => Object.prototype.hasOwnProperty.call(got, key) && compareValues(expected[key], got[key]));
  }
  return JSON.stringify(expected) === JSON.stringify(got);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
