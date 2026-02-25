import { createHash } from "crypto";

export function normalizeApiKey(s: string): string {
  return s.trim();
}

/** SHA-256 hex (lowercase) of normalized api key, UTF-8. Use for storage and lookup. */
export function hashApiKey(s: string): string {
  return createHash("sha256").update(normalizeApiKey(s), "utf8").digest("hex");
}

/** Prefix for display/indexing: "pact_<prefix>..." → first 8 chars after "pact_", else first 8 of key. */
export function makeKeyPrefix(s: string): string {
  const key = normalizeApiKey(s);
  if (key.startsWith("pact_") && key.length > 5) {
    return key.slice(5, 5 + 8).slice(0, 8);
  }
  return key.slice(0, 8);
}
