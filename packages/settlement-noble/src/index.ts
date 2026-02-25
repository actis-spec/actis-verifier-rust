/**
 * @pact/settlement-noble
 *
 * Noble EVM devnet settlement provider: native NOBLE via PactSettlement contract.
 * Flow: prepare → commit → confirm → reconcilePending.
 * Produces a deterministic settlement artifact for Pact transcripts/evidence.
 */

export type {
  AttemptStore,
  NobleDevnetProviderConfig,
  NobleSettlementArtifact,
  NobleSettlementConfig,
  PreparedSettlement,
  PrepareInput,
  ReceiptLogLike,
  SettlementIdempotencyStore,
} from "./types.js";

export {
  toNobleSettlementArtifactV1,
  nobleSettlementArtifactV1ToCanonicalJson,
  type NobleSettlementArtifactV1,
  type ToCanonicalArtifactOptions,
} from "./artifact_canonical.js";

export { createMemoryAttemptStore, createMemoryIdempotencyStore } from "./idempotency_store.js";

export {
  createSettlementProvider,
  type CommitOptionsForProvider,
  type NobleDevnetPublicConfig,
  type SettlementProvider,
} from "./factory.js";

export {
  settleAndProve,
  type SettleAndProveArgs,
  type SettleAndProveOptions,
} from "./settle_and_prove.js";

export { makeMemoV1, MEMO_MAX_LENGTH, type MemoV1Params } from "./memo.js";

export {
  PACT_SETTLEMENT_ABI,
  PACT_SETTLED_TOPIC0,
} from "./abi.js";

export {
  NobleDevnetSettlementProvider,
  prepare,
  prepareFromConfig,
  commit,
  confirm,
  decodePactSettledFromReceipt,
  parseAndVerifyPactSettled,
  reconcilePending,
  NOBLE_DEVNET_RPC,
  NOBLE_DEVNET_CHAIN_ID,
  PACT_SETTLEMENT_ADDRESS,
  type CommitOptions,
} from "./noble_devnet_provider.js";
