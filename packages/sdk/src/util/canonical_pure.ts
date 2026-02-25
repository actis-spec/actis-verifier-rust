/**
 * Deterministic canonical JSON for transcript hashing.
 * No Node or external dependencies. Objects: keys sorted lexicographically.
 * Arrays: order preserved. Deterministic across Node versions.
 */

export function stableCanonicalize(value: unknown): string {
  if (value === null || value === undefined) return JSON.stringify(value);
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    return JSON.stringify(value);
  if (Array.isArray(value)) {
    const items = value.map((item) => stableCanonicalize(item));
    return `[${items.join(",")}]`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value).sort();
    const pairs = keys.map((key) => {
      const v = (value as Record<string, unknown>)[key];
      return `${JSON.stringify(key)}:${stableCanonicalize(v)}`;
    });
    return `{${pairs.join(",")}}`;
  }
  return JSON.stringify(value);
}
