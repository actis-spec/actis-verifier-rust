/**
 * Canonical settlement artifact JSON shape for Noble devnet.
 * This shape is what gets attached to transcripts and evidence bundles.
 * All numeric values are decimal strings; key order is fixed for deterministic JSON.
 */

import type { NobleSettlementArtifact } from "./types.js";

/**
 * Canonical settlement artifact for Noble EVM devnet (transcripts/evidence).
 * All bigint/numeric values are serialized as decimal strings.
 * Optional fields (rpc_url, effective_gas_price_wei, gas_used, total_fee_wei) may be omitted.
 * total_fee_wei is set when both gas_used and effective_gas_price_wei exist (gas_used * effective_gas_price_wei).
 * Fee currency is not assumed; only wei numerics are recorded.
 */
export interface NobleSettlementArtifactV1 {
  kind: "noble_evm_settlement";
  chain_id: number;
  rpc_url?: string;
  settlement_contract: string;
  tx_hash: string;
  block_number: number;
  block_timestamp: number;
  log_index: number;
  from: string;
  to: string;
  amount_wei: string;
  memo: string;
  effective_gas_price_wei?: string;
  gas_used?: string;
  /** Set when both gas_used and effective_gas_price_wei exist: gas_used * effective_gas_price_wei (decimal string). */
  total_fee_wei?: string;
}

/** Options when building the canonical artifact (e.g. from receipt). */
export interface ToCanonicalArtifactOptions {
  rpc_url?: string;
  effective_gas_price_wei?: bigint;
  gas_used?: bigint;
}

/**
 * Build the canonical artifact (V1) from the internal NobleSettlementArtifact.
 * Use this output to attach to transcript metadata (e.g. metadata.settlement_artifacts)
 * or evidence bundles in the same style as other settlement attempts.
 * All bigint values are serialized as decimal strings. Gas fields come from the
 * artifact when present (confirm() populates them from the receipt).
 */
export function toNobleSettlementArtifactV1(
  artifact: NobleSettlementArtifact,
  options?: ToCanonicalArtifactOptions
): NobleSettlementArtifactV1 {
  const base: NobleSettlementArtifactV1 = {
    kind: "noble_evm_settlement",
    chain_id: artifact.chainId,
    settlement_contract: artifact.contractAddress,
    tx_hash: artifact.txHash,
    block_number: artifact.blockNumber,
    block_timestamp: artifact.blockTimestamp,
    log_index: artifact.logIndex,
    from: artifact.from,
    to: artifact.to,
    amount_wei: artifact.amountWei,
    memo: artifact.memo,
  };
  if (options?.rpc_url !== undefined) base.rpc_url = options.rpc_url;
  if (artifact.effectiveGasPriceWei !== undefined)
    base.effective_gas_price_wei = artifact.effectiveGasPriceWei;
  else if (options?.effective_gas_price_wei !== undefined)
    base.effective_gas_price_wei = String(options.effective_gas_price_wei);
  if (artifact.gasUsed !== undefined) base.gas_used = artifact.gasUsed;
  else if (options?.gas_used !== undefined) base.gas_used = String(options.gas_used);
  if (base.gas_used !== undefined && base.effective_gas_price_wei !== undefined) {
    base.total_fee_wei = (BigInt(base.gas_used) * BigInt(base.effective_gas_price_wei)).toString();
  }
  return base;
}

/** Key order for deterministic JSON (alphabetical). */
const CANONICAL_KEYS: (keyof NobleSettlementArtifactV1)[] = [
  "amount_wei",
  "block_number",
  "block_timestamp",
  "chain_id",
  "effective_gas_price_wei",
  "from",
  "gas_used",
  "kind",
  "log_index",
  "memo",
  "rpc_url",
  "settlement_contract",
  "to",
  "total_fee_wei",
  "tx_hash",
];

/**
 * Serialize the canonical artifact to deterministic JSON (stable key order).
 * Use this when hashing or embedding in transcripts/evidence so the same artifact
 * always produces the same string.
 */
export function nobleSettlementArtifactV1ToCanonicalJson(
  artifact: NobleSettlementArtifactV1
): string {
  const parts: string[] = [];
  for (const key of CANONICAL_KEYS) {
    const value = artifact[key];
    if (value === undefined) continue;
    parts.push(`${JSON.stringify(key)}:${JSON.stringify(value)}`);
  }
  return `{${parts.join(",")}}`;
}
