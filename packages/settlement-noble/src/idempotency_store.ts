/**
 * In-memory attempt store for duplicate send prevention.
 * Persists only attemptId → txHash (no secrets). Suitable for smoke scripts and
 * single-process use; use a shared store (e.g. DB, Redis) for multi-instance.
 */

import type { AttemptStore, SettlementIdempotencyStore } from "./types.js";

/**
 * Returns an in-memory AttemptStore (getTxHash / putTxHash).
 * Used by smoke_devnet.ts and tests. Only tx hashes are stored; private keys never touch the store.
 */
export function createMemoryAttemptStore(): AttemptStore {
  const map = new Map<string, string>();
  return {
    getTxHash(attemptId: string): string | null {
      return map.get(attemptId) ?? null;
    },
    putTxHash(attemptId: string, txHash: string): void {
      map.set(attemptId, txHash);
    },
  };
}

/**
 * Returns an in-memory store that maps attemptId to txHash (SettlementIdempotencyStore API).
 * @deprecated Prefer createMemoryAttemptStore(). Kept for backward compatibility.
 */
export function createMemoryIdempotencyStore(): SettlementIdempotencyStore {
  const store = createMemoryAttemptStore();
  return {
    getTxHashForAttempt(attemptId: string): string | null {
      return store.getTxHash(attemptId);
    },
    saveTxHashForAttempt(attemptId: string, txHash: string): void {
      store.putTxHash(attemptId, txHash);
    },
  };
}
