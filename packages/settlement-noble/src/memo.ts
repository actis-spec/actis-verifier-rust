/**
 * Deterministic memo format for Pact settlement on Noble devnet.
 * Format: PACT:v4;intent=<id>;attempt=<id>;h=<short> (h omitted if not provided).
 * Bounded to 180 chars for contract compatibility.
 */

export const MEMO_MAX_LENGTH = 180;

export interface MemoV1Params {
  intentId: string;
  attemptId: string;
  /** Optional transcript root hash (short); if omitted, h= is not included. */
  transcriptRootHashShort?: string;
}

/**
 * Build a deterministic v1 memo string for settlement.
 * Format: "PACT:v4;intent=<intentId>;attempt=<attemptId>;h=<transcriptRootHashShort>"
 * (omit ";h=..." when transcriptRootHashShort is missing).
 * Throws if result length would exceed MEMO_MAX_LENGTH (180 chars).
 */
export function makeMemoV1(params: MemoV1Params): string {
  const { intentId, attemptId, transcriptRootHashShort } = params;
  let memo = `PACT:v4;intent=${intentId};attempt=${attemptId}`;
  if (transcriptRootHashShort != null && transcriptRootHashShort !== "") {
    memo += `;h=${transcriptRootHashShort}`;
  }
  if (memo.length > MEMO_MAX_LENGTH) {
    throw new Error(`Memo length ${memo.length} exceeds maximum ${MEMO_MAX_LENGTH} characters`);
  }
  return memo;
}
