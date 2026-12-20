/**
 * Clone a value into JSON data without mutating or sharing references with the
 * source. Object properties whose value is `undefined` disappear and dates
 * become ISO strings, so the returned value is always safe to put on the wire.
 */
export function cloneDslValue<T>(value: T): T {
  if (value instanceof Date) {
    return value.toISOString() as unknown as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => cloneDslValue(item)) as unknown as T;
  }

  if (value !== null && typeof value === "object") {
    const clone: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (item !== undefined) clone[key] = cloneDslValue(item);
    }
    return clone as T;
  }

  return value;
}
