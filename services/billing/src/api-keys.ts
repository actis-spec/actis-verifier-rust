import { randomBytes } from "crypto";
import { hashApiKey, makeKeyPrefix } from "./api_key_hash.js";

export function generateApiKey(): { plaintext: string; hash: string; prefix: string } {
  const raw = randomBytes(24).toString("base64url");
  const api_key = `pact_${raw}`;
  const key_hash = hashApiKey(api_key);
  const key_prefix = makeKeyPrefix(api_key);
  return { plaintext: api_key, hash: key_hash, prefix: key_prefix };
}
