/**
 * Types for Noble devnet settlement provider.
 */

/** Prepared settlement (output of prepare, input to commit/confirm). */
export interface PreparedSettlement {
  to: string;
  amountWei: bigint;
  memo: string;
  chainId: number;
  contractAddress: string;
  /** Echoed from prepare input for reference. */
  intentId?: string;
  attemptId?: string;
}

/**
 * Deterministic settlement artifact for Pact transcripts/evidence.
 * All fields are stable so the artifact can be hashed or attached as-is.
 * Optional gas fields are populated from the receipt when available.
 */
export interface NobleSettlementArtifact {
  chainId: number;
  contractAddress: string;
  txHash: string;
  blockNumber: number;
  blockTimestamp: number;
  from: string;
  to: string;
  amountWei: string;
  memo: string;
  /** Log index of the PactSettled event in the receipt. */
  logIndex: number;
  /** From receipt when available (decimal string). */
  gasUsed?: string;
  /** From receipt when available (decimal string). */
  effectiveGasPriceWei?: string;
}

/** Config for prepare() (minimal; use PrepareInput for full validation). */
export interface NobleSettlementConfig {
  to: string;
  amountWei: bigint;
  memo: string;
}

/** Input for prepare(); validated before returning PreparedSettlement. */
export interface PrepareInput {
  intentId: string;
  attemptId: string;
  to: string;
  amountWei: bigint;
  memo: string;
}

/**
 * Attempt store for settlement commit: maps attemptId → txHash only.
 * Used to avoid duplicate on-chain sends when the client retries after a timeout or
 * network failure. Only transaction hashes are persisted; no private keys or signing material.
 */
export interface AttemptStore {
  getTxHash(attemptId: string): string | null;
  putTxHash(attemptId: string, txHash: string): void;
}

/**
 * Idempotency store for settlement commit: maps attemptId → txHash only.
 * Used to avoid duplicate on-chain sends when the client retries after a timeout or
 * network failure: the first commit stores the tx hash; a retry with the same attemptId
 * returns the stored hash without broadcasting again. Only transaction hashes are
 * persisted; no private keys or signing material.
 * @deprecated Prefer AttemptStore (createMemoryAttemptStore). Kept for backward compatibility.
 */
export interface SettlementIdempotencyStore {
  /** Returns the tx hash already recorded for this attempt, or null if none. */
  getTxHashForAttempt(attemptId: string): string | null;
  /** Records the tx hash for this attempt immediately after broadcast. */
  saveTxHashForAttempt(attemptId: string, txHash: string): void;
}

/**
 * Provider-level config for noble_devnet (public only; private key from env).
 * Safe to attach to transcripts/evidence (no secrets).
 */
export interface NobleDevnetProviderConfig {
  rpcUrl?: string;
  chainId?: number;
  settlementContract?: string;
  confirmations?: number;
  /** Optional attempt store for duplicate send prevention (attemptId → txHash only; no secrets). */
  attemptStore?: AttemptStore;
  /** @deprecated Use attemptStore. Optional idempotency store; used if attemptStore is not set. */
  idempotencyStore?: SettlementIdempotencyStore;
}

/**
 * Minimal log-like shape for decodePactSettledFromReceipt (no dependency on full receipt).
 * Used by the pure decode+verify function and by tests with synthetic logs.
 */
export interface ReceiptLogLike {
  address: string;
  topics: string[];
  data: string;
  index: number;
}
